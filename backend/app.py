import json
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from io import BytesIO
from pathlib import Path

import fitz
import pytesseract
from flask import Flask, jsonify, request
from flask_cors import CORS
from PIL import Image, UnidentifiedImageError
from pytesseract import TesseractError, TesseractNotFoundError


ROOT = Path(__file__).resolve().parent
DATABASE = Path(os.environ.get("WATTWISE_DATABASE", ROOT / "wattwise.db"))
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_PDF_PAGES = 5
WASTAGE_CATEGORIES = ("lighting", "fans", "ac", "equipment")
SEASONS = ("Summer", "Monsoon", "Winter", "Spring", "Autumn", "Other")


def extract_pdf_text(data):
    try:
        document = fitz.open(stream=data, filetype="pdf")
    except (fitz.FileDataError, fitz.EmptyFileError, ValueError):
        return "", "The selected file is not a readable PDF."

    if document.needs_pass:
        document.close()
        return "", "Password-protected PDFs are not supported. Upload an unlocked bill."
    if document.page_count == 0:
        document.close()
        return "", "The PDF has no pages to scan."
    if document.page_count > MAX_PDF_PAGES:
        document.close()
        return "", f"The PDF has too many pages. Upload a bill with {MAX_PDF_PAGES} pages or fewer."

    try:
        pages = []
        for page in document:
            page_text = page.get_text("text").strip()
            if len(page_text) >= 10:
                pages.append(page_text)
                continue
            if page.rect.width * page.rect.height * 2.25 > 20_000_000:
                return "", "A PDF page is too large to scan. Upload a lower-resolution copy."
            pixmap = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
            image = Image.open(BytesIO(pixmap.tobytes("png"))).convert("RGB")
            pages.append(pytesseract.image_to_string(image))
    except (TesseractError, TesseractNotFoundError):
        raise
    except (fitz.FileDataError, Image.DecompressionBombError, ValueError, RuntimeError):
        return "", "The PDF could not be decoded. Try a different copy of the bill."
    finally:
        document.close()

    return "\n".join(pages), ""


def create_app(database_path=None):
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES
    default_origins = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "https://watt-wise-sme-8tid.vercel.app",
    ]
    configured_origins = os.environ.get("WATTWISE_CORS_ORIGINS", "")
    cors_origins = default_origins + [
        origin.strip().rstrip("/")
        for origin in configured_origins.split(",")
        if origin.strip()
    ]
    cors_origins = list(dict.fromkeys(cors_origins))
    if "*" in cors_origins:
        raise ValueError("WATTWISE_CORS_ORIGINS must contain explicit frontend origins, not '*'.")
    CORS(app, resources={r"/api/*": {"origins": cors_origins}})
    db_path = (
        Path(database_path)
        if database_path is not None
        else Path(os.environ.get("WATTWISE_DATABASE", DATABASE))
    )

    @contextmanager
    def connect_db():
        db_path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(db_path)
        connection.row_factory = sqlite3.Row
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def initialize_db():
        with connect_db() as connection:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS bills (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    units REAL NOT NULL,
                    amount REAL NOT NULL,
                    period TEXT NOT NULL,
                    tariff REAL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS appliances (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    wattage REAL NOT NULL,
                    quantity INTEGER NOT NULL,
                    hours_per_day REAL NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS wastage_profiles (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    opening_time TEXT NOT NULL,
                    closing_time TEXT NOT NULL,
                    loads TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS solar_profiles (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    inputs TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS season_settings (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    season TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                """
            )
            bill_columns = {
                row["name"] for row in connection.execute("PRAGMA table_info(bills)").fetchall()
            }
            if "tariff" not in bill_columns:
                connection.execute("ALTER TABLE bills ADD COLUMN tariff REAL")

    initialize_db()

    def error(message, status=400):
        return jsonify({"error": message}), status

    def clean_number(value, name, minimum=0):
        try:
            number = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"{name} must be a number.")
        if not (number >= minimum and number < float("inf")):
            raise ValueError(f"{name} must be at least {minimum}.")
        return number

    def bill_dict(row):
        return {key: row[key] for key in ("id", "units", "amount", "period", "tariff", "created_at")}

    def appliance_dict(row):
        return {key: row[key] for key in ("id", "name", "wattage", "quantity", "hours_per_day")}

    def wastage_profile_dict(row):
        return {
            "opening_time": row["opening_time"],
            "closing_time": row["closing_time"],
            "loads": json.loads(row["loads"]),
            "updated_at": row["updated_at"],
        }

    def solar_profile_dict(row):
        return {**json.loads(row["inputs"]), "updated_at": row["updated_at"]}

    @app.get("/")
    def root_health():
        return "WattWise Backend is Running Successfully!"

    @app.get("/health")
    def health_check():
        return jsonify({"status": "success", "message": "Backend is working"})

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    @app.get("/api/season")
    def get_selected_season():
        with connect_db() as connection:
            row = connection.execute(
                "SELECT season FROM season_settings WHERE id = 1"
            ).fetchone()
        return jsonify({"season": row["season"] if row else None})

    @app.put("/api/season")
    def save_selected_season():
        data = request.get_json(silent=True) or {}
        if not isinstance(data, dict):
            return error("Provide the selected season as a JSON object.")
        season = data.get("season")
        if season not in SEASONS:
            return error(f"Choose one of the available seasons: {', '.join(SEASONS)}.")
        with connect_db() as connection:
            connection.execute(
                """INSERT INTO season_settings (id, season, updated_at)
                   VALUES (1, ?, ?)
                   ON CONFLICT(id) DO UPDATE SET
                       season = excluded.season,
                       updated_at = excluded.updated_at""",
                (season, datetime.now().isoformat(timespec="seconds")),
            )
        return jsonify({"season": season})

    @app.get("/api/bills")
    def list_bills():
        with connect_db() as connection:
            rows = connection.execute(
                "SELECT id, units, amount, period, tariff, created_at FROM bills ORDER BY id DESC"
            ).fetchall()
        return jsonify([bill_dict(row) for row in rows])

    @app.post("/api/bills")
    def create_bill():
        payload = request.get_json(silent=True) or {}
        period = str(payload.get("period", "")).strip()
        if not period or len(period) > 80:
            return error("Enter a billing period (up to 80 characters).")
        try:
            units = clean_number(payload.get("units"), "Units", 0.001)
            amount = clean_number(payload.get("amount"), "Bill amount")
            tariff = clean_number(payload["tariff"], "Tariff") if payload.get("tariff") not in (None, "") else None
        except ValueError as exc:
            return error(str(exc))
        with connect_db() as connection:
            cursor = connection.execute(
                "INSERT INTO bills (units, amount, period, tariff, created_at) VALUES (?, ?, ?, ?, ?)",
                (units, amount, period, tariff, datetime.now().isoformat(timespec="seconds")),
            )
            row = connection.execute(
                "SELECT id, units, amount, period, tariff, created_at FROM bills WHERE id = ?",
                (cursor.lastrowid,),
            ).fetchone()
        return jsonify(bill_dict(row)), 201

    @app.get("/api/wastage-profile")
    def get_wastage_profile():
        with connect_db() as connection:
            row = connection.execute(
                "SELECT opening_time, closing_time, loads, updated_at FROM wastage_profiles WHERE id = 1"
            ).fetchone()
        return jsonify({"profile": wastage_profile_dict(row) if row else None})

    @app.put("/api/wastage-profile")
    def save_wastage_profile():
        payload = request.get_json(silent=True) or {}
        opening_time = str(payload.get("opening_time", ""))
        closing_time = str(payload.get("closing_time", ""))
        time_pattern = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")
        if not time_pattern.fullmatch(opening_time) or not time_pattern.fullmatch(closing_time):
            return error("Enter valid shop opening and closing times.")

        opening_minutes = int(opening_time[:2]) * 60 + int(opening_time[3:])
        closing_minutes = int(closing_time[:2]) * 60 + int(closing_time[3:])
        operating_minutes = (closing_minutes - opening_minutes) % (24 * 60)
        if operating_minutes == 0:
            operating_minutes = 24 * 60
        closed_hours = (24 * 60 - operating_minutes) / 60

        loads = payload.get("loads")
        if not isinstance(loads, dict) or set(loads) != set(WASTAGE_CATEGORIES):
            return error("Provide after-hours wattage and hours for lights, fans, AC, and equipment.")
        clean_loads = {}
        try:
            for category in WASTAGE_CATEGORIES:
                details = loads[category]
                if not isinstance(details, dict):
                    return error(f"Enter valid after-hours details for {category}.")
                watts = clean_number(details.get("watts"), f"{category.title()} wattage")
                hours = clean_number(details.get("hours_after_close"), f"{category.title()} after-hours")
                if watts > 50000:
                    return error(f"{category.title()} wattage must be at most 50,000 W.")
                if hours > closed_hours:
                    return error(
                        f"{category.title()} after-hours cannot exceed {closed_hours:g} closed hours."
                    )
                clean_loads[category] = {"watts": watts, "hours_after_close": hours}
        except ValueError as exc:
            return error(str(exc))

        updated_at = datetime.now().isoformat(timespec="seconds")
        with connect_db() as connection:
            connection.execute(
                """INSERT INTO wastage_profiles (id, opening_time, closing_time, loads, updated_at)
                   VALUES (1, ?, ?, ?, ?)
                   ON CONFLICT(id) DO UPDATE SET
                       opening_time = excluded.opening_time,
                       closing_time = excluded.closing_time,
                       loads = excluded.loads,
                       updated_at = excluded.updated_at""",
                (opening_time, closing_time, json.dumps(clean_loads), updated_at),
            )
            row = connection.execute(
                "SELECT opening_time, closing_time, loads, updated_at FROM wastage_profiles WHERE id = 1"
            ).fetchone()
        return jsonify({"profile": wastage_profile_dict(row)})

    @app.get("/api/solar-profile")
    def get_solar_profile():
        with connect_db() as connection:
            row = connection.execute(
                "SELECT inputs, updated_at FROM solar_profiles WHERE id = 1"
            ).fetchone()
        return jsonify({"profile": solar_profile_dict(row) if row else None})

    @app.put("/api/solar-profile")
    def save_solar_profile():
        payload = request.get_json(silent=True) or {}
        numeric_fields = {
            "monthly_consumption": (0.1, 1000000, "Monthly consumption"),
            "rooftop_area": (0.1, 1000000, "Rooftop area"),
            "tariff": (0, 100000, "Electricity tariff"),
            "backup_hours": (0, 24, "Backup hours"),
            "critical_load_kw": (0, 100000, "Critical load"),
            "solar_cost_per_kw": (0, 100000000, "Solar cost per kW"),
            "battery_cost_per_kwh": (0, 100000000, "Battery cost per kWh"),
            "solar_yield_per_kw_month": (0.1, 10000, "Solar yield assumption"),
            "area_per_kw": (0.1, 1000, "Area per kW"),
            "grid_emissions_factor": (0, 100, "Grid emissions factor"),
            "system_lifetime_years": (1, 50, "System lifetime"),
        }
        if not isinstance(payload, dict) or set(payload) != set(numeric_fields):
            return error("Provide all solar, roof, tariff, backup, and estimate assumption fields.")
        clean_inputs = {}
        try:
            for key, (minimum, maximum, label) in numeric_fields.items():
                value = clean_number(payload.get(key), label, minimum)
                if value > maximum:
                    return error(f"{label} must be no more than {maximum:g}.")
                if key == "system_lifetime_years" and int(value) != value:
                    return error("System lifetime must be a whole number of years.")
                clean_inputs[key] = int(value) if key == "system_lifetime_years" else value
        except ValueError as exc:
            return error(str(exc))
        if clean_inputs["backup_hours"] > 0 and clean_inputs["critical_load_kw"] <= 0:
            return error("Enter the essential load in kW when backup hours are requested.")

        updated_at = datetime.now().isoformat(timespec="seconds")
        with connect_db() as connection:
            connection.execute(
                """INSERT INTO solar_profiles (id, inputs, updated_at)
                   VALUES (1, ?, ?)
                   ON CONFLICT(id) DO UPDATE SET
                       inputs = excluded.inputs,
                       updated_at = excluded.updated_at""",
                (json.dumps(clean_inputs), updated_at),
            )
            row = connection.execute(
                "SELECT inputs, updated_at FROM solar_profiles WHERE id = 1"
            ).fetchone()
        return jsonify({"profile": solar_profile_dict(row)})

    @app.get("/api/appliances")
    def list_appliances():
        with connect_db() as connection:
            rows = connection.execute(
                "SELECT id, name, wattage, quantity, hours_per_day FROM appliances ORDER BY id"
            ).fetchall()
        return jsonify([appliance_dict(row) for row in rows])

    @app.post("/api/appliances")
    def create_appliance():
        payload = request.get_json(silent=True) or {}
        name = str(payload.get("name", "")).strip()
        if not name or len(name) > 60:
            return error("Enter an appliance name (up to 60 characters).")
        try:
            wattage = clean_number(payload.get("wattage"), "Wattage", 0.1)
            quantity_value = clean_number(payload.get("quantity"), "Quantity", 1)
            hours = clean_number(payload.get("hours_per_day"), "Daily hours")
        except ValueError as exc:
            return error(str(exc))
        if quantity_value > 500 or int(quantity_value) != quantity_value:
            return error("Quantity must be a whole number between 1 and 500.")
        if wattage > 100000 or hours > 24:
            return error("Wattage must be at most 100,000 W and daily hours at most 24.")
        with connect_db() as connection:
            cursor = connection.execute(
                """INSERT INTO appliances (name, wattage, quantity, hours_per_day, created_at)
                   VALUES (?, ?, ?, ?, ?)""",
                (name, wattage, int(quantity_value), hours, datetime.now().isoformat(timespec="seconds")),
            )
            row = connection.execute(
                "SELECT id, name, wattage, quantity, hours_per_day FROM appliances WHERE id = ?",
                (cursor.lastrowid,),
            ).fetchone()
        return jsonify(appliance_dict(row)), 201

    @app.delete("/api/appliances/<int:appliance_id>")
    def delete_appliance(appliance_id):
        with connect_db() as connection:
            cursor = connection.execute("DELETE FROM appliances WHERE id = ?", (appliance_id,))
        if not cursor.rowcount:
            return error("Appliance not found.", 404)
        return "", 204

    @app.post("/api/ocr")
    def scan_bill():
        uploaded = request.files.get("image")
        if uploaded is None or not uploaded.filename:
            return error("Choose a PDF, JPG, or PNG bill to scan.")
        file_extension = Path(uploaded.filename).suffix.lower()
        if file_extension not in ALLOWED_EXTENSIONS:
            return error("Upload a PDF, JPG, JPEG, or PNG bill.")
        data = uploaded.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            return error("The bill file must be smaller than 8 MB.")
        if not data:
            return error("The selected file is empty.")

        try:
            if file_extension == ".pdf":
                text, document_error = extract_pdf_text(data)
                if document_error:
                    return error(document_error)
            else:
                image = Image.open(BytesIO(data))
                if image.format not in {"JPEG", "PNG"}:
                    return error("The selected file is not a readable JPG or PNG image.")
                if image.width * image.height > 20_000_000:
                    return error("The bill image is too large to process. Choose an image under 20 megapixels.")
                image.verify()
                image = Image.open(BytesIO(data)).convert("RGB")
                text = pytesseract.image_to_string(image)
        except TesseractNotFoundError:
            return error(
                "Tesseract OCR is not installed or is not on PATH. Install Tesseract, then restart the backend.",
                503,
            )
        except TesseractError:
            return error("OCR could not read this bill. Try a clearer scan or enter the bill details manually.", 422)
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError):
            return error("The selected file is not a readable PDF, JPG, or PNG bill.")
        if not text.strip():
            return error("No readable text was found in the bill. Try a clearer file or enter the details manually.", 422)
        return jsonify({"text": text, "fields": extract_bill_fields(text)})

    @app.errorhandler(413)
    def upload_too_large(_exc):
        return error("The image must be smaller than 8 MB.", 413)

    return app





def extract_bill_fields(text):
    normalized = text.replace(",", "")
    unit_matches = re.findall(
        r"(?:units?\s*(?:consumed|used)?|consumption|kwh|kilowatt[- ]?hours?)"
        r"\s*(?:[:\-]|\s){0,4}\s*(\d+(?:\.\d+)?)",
        normalized,
        flags=re.IGNORECASE,
    )
    amount_match = re.search(
        r"(?:total\s*amount|amount\s*(?:payable|due)|total\s*bill|net\s*amount|bill\s*amount)"
        r"\D{0,24}(?:₹|INR|Rs\.?)?\s*(\d+(?:\.\d{1,2})?)",
        normalized,
        flags=re.IGNORECASE,
    )
    tariff_match = re.search(
        r"(?:tariff(?:\s+rate)?|rate\s+per\s+(?:unit|kwh)|unit\s+rate|"
        r"price\s+per\s+(?:unit|kwh)|per\s+unit|energy\s+charge\s+rate)"
        r"\D{0,24}(?:₹|INR|Rs\.?)?\s*(\d+(?:\.\d{1,4})?)",
        normalized,
        re.IGNORECASE,
    )
    if not amount_match:
        currency_matches = list(
            re.finditer(r"(?:₹|INR|Rs\.?)\s*(\d+(?:\.\d{1,2})?)", normalized, re.IGNORECASE)
        )
        if tariff_match:
            currency_matches = [
                match
                for match in currency_matches
                if match.start() < tariff_match.start() or match.start() >= tariff_match.end()
            ]
        amount_match = currency_matches[-1] if currency_matches else None

    period = ""
    date_range = re.search(
        r"(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\s*(?:to|[-–])\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})",
        text,
        re.IGNORECASE,
    )
    month_period = re.search(
        r"\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
        r"jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
        r"\s+\d{4})\b",
        text,
        re.IGNORECASE,
    )
    if date_range:
        period = f"{date_range.group(1)} – {date_range.group(2)}"
    elif month_period:
        period = month_period.group(1).title()

    return {
        "units": unit_matches[-1] if unit_matches else "",
        "amount": amount_match.group(1) if amount_match else "",
        "period": period,
        "tariff": tariff_match.group(1) if tariff_match else "",
    }


app = create_app()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")), debug=False)
