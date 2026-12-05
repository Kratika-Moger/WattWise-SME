import sqlite3
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

import fitz
from PIL import Image
from pytesseract import TesseractNotFoundError
from app import create_app, extract_bill_fields


class WattWiseApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.app = create_app(Path(self.temp_dir.name) / "test.sqlite").test_client()

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_health_route_and_vite_cors(self):
        root_response = self.app.get("/")
        self.assertEqual(root_response.status_code, 200)
        self.assertEqual(root_response.get_data(as_text=True), "WattWise Backend is Running Successfully!")
        self.assertEqual(
            self.app.get("/health").get_json(),
            {"status": "success", "message": "Backend is working"},
        )

        response = self.app.get("/api/health", headers={"Origin": "http://127.0.0.1:5173"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ok"})
        self.assertEqual(
            response.headers.get("Access-Control-Allow-Origin"),
            "http://127.0.0.1:5173",
        )
        localhost_3000 = self.app.get(
            "/api/health",
            headers={"Origin": "http://localhost:3000"},
        )
        self.assertEqual(
            localhost_3000.headers.get("Access-Control-Allow-Origin"),
            "http://localhost:3000",
        )
        vercel_origin = self.app.get(
            "/api/health",
            headers={"Origin": "https://watt-wise-sme-8tid.vercel.app"},
        )
        self.assertEqual(
            vercel_origin.headers.get("Access-Control-Allow-Origin"),
            "https://watt-wise-sme-8tid.vercel.app",
        )
        preflight = self.app.options(
            "/api/ocr",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        self.assertEqual(preflight.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173")
        vercel_preflight = self.app.options(
            "/api/ocr",
            headers={
                "Origin": "https://watt-wise-sme-8tid.vercel.app",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        self.assertEqual(vercel_preflight.status_code, 200)
        self.assertEqual(
            vercel_preflight.headers.get("Access-Control-Allow-Origin"),
            "https://watt-wise-sme-8tid.vercel.app",
        )

    def test_cors_origins_are_configurable(self):
        cors_origins = "https://wattwise.vercel.app,https://dashboard.example.com"
        database_path = Path(self.temp_dir.name) / "cors.sqlite"
        with patch.dict("os.environ", {"WATTWISE_CORS_ORIGINS": cors_origins}):
            configured_app = create_app(database_path).test_client()

        allowed = configured_app.get(
            "/api/health",
            headers={"Origin": "https://wattwise.vercel.app"},
        )
        self.assertEqual(
            allowed.headers.get("Access-Control-Allow-Origin"),
            "https://wattwise.vercel.app",
        )
        self.assertEqual(
            configured_app.get(
                "/api/health",
                headers={"Origin": "http://localhost:3000"},
            ).headers.get("Access-Control-Allow-Origin"),
            "http://localhost:3000",
        )
        self.assertEqual(
            configured_app.get(
                "/api/health",
                headers={"Origin": "https://watt-wise-sme-8tid.vercel.app"},
            ).headers.get("Access-Control-Allow-Origin"),
            "https://watt-wise-sme-8tid.vercel.app",
        )
        localhost_5173 = configured_app.get(
            "/api/health",
            headers={"Origin": "http://localhost:5173"},
        )
        self.assertEqual(
            localhost_5173.headers.get("Access-Control-Allow-Origin"),
            "http://localhost:5173",
        )

    def test_cors_rejects_wildcard_origins(self):
        with patch.dict("os.environ", {"WATTWISE_CORS_ORIGINS": "*"}):
            with self.assertRaisesRegex(ValueError, "explicit frontend origins"):
                create_app(Path(self.temp_dir.name) / "wildcard.sqlite")

    def test_database_path_uses_environment_variable(self):
        database_path = Path(self.temp_dir.name) / "configured.sqlite"
        with patch.dict("os.environ", {"WATTWISE_DATABASE": str(database_path)}):
            configured_app = create_app().test_client()

        configured_app.get("/api/health")
        self.assertTrue(database_path.exists())

    def test_required_api_routes_are_registered(self):
        expected = {
            ("GET", "/"),
            ("GET", "/health"),
            ("GET", "/api/health"),
            ("GET", "/api/bills"),
            ("POST", "/api/bills"),
            ("POST", "/api/ocr"),
            ("GET", "/api/appliances"),
            ("POST", "/api/appliances"),
            ("GET", "/api/season"),
            ("PUT", "/api/season"),
            ("GET", "/api/wastage-profile"),
            ("PUT", "/api/wastage-profile"),
            ("GET", "/api/solar-profile"),
            ("PUT", "/api/solar-profile"),
        }
        registered = {
            (method, rule.rule)
            for rule in self.app.application.url_map.iter_rules()
            for method in rule.methods
            if method in {"GET", "POST", "PUT"}
        }
        self.assertTrue(expected.issubset(registered), expected - registered)
        self.assertNotIn(("GET", "/api/weather"), registered)

    def test_bill_records_are_saved_and_listed(self):
        response = self.app.post(
            "/api/bills",
            json={"units": 240, "amount": 1860.5, "period": "May 2026", "tariff": 8.5},
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["units"], 240)
        saved_bill = self.app.get("/api/bills").get_json()[0]
        self.assertEqual(saved_bill["period"], "May 2026")
        self.assertEqual(saved_bill["tariff"], 8.5)

    def test_invalid_bill_is_rejected(self):
        response = self.app.post("/api/bills", json={"units": 0, "amount": 10, "period": "May"})
        self.assertEqual(response.status_code, 400)

    def test_wastage_profile_is_validated_and_persisted(self):
        profile = {
            "opening_time": "09:00",
            "closing_time": "21:00",
            "loads": {
                "lighting": {"watts": 100, "hours_after_close": 2},
                "fans": {"watts": 150, "hours_after_close": 3},
                "ac": {"watts": 1200, "hours_after_close": 1},
                "equipment": {"watts": 120, "hours_after_close": 2},
            },
        }
        saved = self.app.put("/api/wastage-profile", json=profile)
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(
            self.app.get("/api/wastage-profile").get_json()["profile"]["loads"]["ac"],
            {"watts": 1200, "hours_after_close": 1},
        )
        profile["loads"]["ac"]["hours_after_close"] = 13
        self.assertEqual(self.app.put("/api/wastage-profile", json=profile).status_code, 400)

    def test_solar_profile_is_validated_and_persisted(self):
        profile = {
            "monthly_consumption": 486,
            "rooftop_area": 40,
            "tariff": 8.5,
            "backup_hours": 4,
            "critical_load_kw": 1.2,
            "solar_cost_per_kw": 55000,
            "battery_cost_per_kwh": 25000,
            "solar_yield_per_kw_month": 120,
            "area_per_kw": 6,
            "grid_emissions_factor": 0.716,
            "system_lifetime_years": 25,
        }
        saved = self.app.put("/api/solar-profile", json=profile)
        self.assertEqual(saved.status_code, 200)
        loaded = self.app.get("/api/solar-profile").get_json()["profile"]
        self.assertEqual(loaded["monthly_consumption"], 486)
        self.assertEqual(loaded["system_lifetime_years"], 25)
        profile["critical_load_kw"] = 0
        self.assertEqual(self.app.put("/api/solar-profile", json=profile).status_code, 400)
        profile["critical_load_kw"] = 1.2
        profile["solar_yield_per_kw_month"] = 10001
        self.assertEqual(self.app.put("/api/solar-profile", json=profile).status_code, 400)
        self.assertEqual(self.app.put("/api/solar-profile", json={}).status_code, 400)

    def test_selected_season_is_saved_and_retrieved_from_sqlite(self):
        self.assertEqual(self.app.get("/api/season").get_json(), {"season": None})
        saved = self.app.put("/api/season", json={"season": "Monsoon"})
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(saved.get_json(), {"season": "Monsoon"})

        reopened_app = create_app(Path(self.temp_dir.name) / "test.sqlite").test_client()
        self.assertEqual(reopened_app.get("/api/season").get_json(), {"season": "Monsoon"})
        self.assertEqual(
            reopened_app.put("/api/season", json={"season": "Winter"}).get_json(),
            {"season": "Winter"},
        )
        self.assertEqual(self.app.get("/api/season").get_json(), {"season": "Winter"})

    def test_invalid_season_is_rejected_without_overwriting_saved_season(self):
        self.assertEqual(self.app.put("/api/season", json={"season": "Summer"}).status_code, 200)
        self.assertEqual(self.app.put("/api/season", json={"season": "Summer "}).status_code, 400)
        self.assertEqual(self.app.put("/api/season", json={}).status_code, 400)
        self.assertEqual(self.app.put("/api/season", json=["Winter"]).status_code, 400)
        self.assertEqual(self.app.get("/api/season").get_json(), {"season": "Summer"})

    def test_scanned_pdf_returns_bill_fields(self):
        document = fitz.open()
        document.new_page()
        pdf_bytes = document.tobytes()
        document.close()
        ocr_text = (
            "Units consumed: 245 kWh\nBilling period: 01/05/2026 to 31/05/2026\n"
            "Total amount: Rs. 1,820.50\nTariff rate: Rs. 8.50 per kWh"
        )
        with patch("app.pytesseract.image_to_string", return_value=ocr_text) as ocr:
            response = self.app.post(
                "/api/ocr",
                data={"image": (BytesIO(pdf_bytes), "electricity-bill.pdf")},
                content_type="multipart/form-data",
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json()["fields"],
            {
                "units": "245",
                "amount": "1820.50",
                "period": "01/05/2026 – 31/05/2026",
                "tariff": "8.50",
            },
        )
        ocr.assert_called_once()

    def test_png_and_jpeg_uploads_extract_bill_fields(self):
        ocr_text = (
            "Units consumed: 245 kWh\nBilling period: May 2026\n"
            "Total amount: Rs. 1,820.50\nTariff rate: Rs. 8.50 per kWh"
        )
        for image_format, filename in (
            ("PNG", "electricity-bill.png"),
            ("JPEG", "electricity-bill.jpg"),
            ("JPEG", "electricity-bill.jpeg"),
        ):
            image = Image.new("RGB", (40, 40), "white")
            image_bytes = BytesIO()
            image.save(image_bytes, format=image_format)
            image_bytes.seek(0)
            with patch("app.pytesseract.image_to_string", return_value=ocr_text) as ocr:
                response = self.app.post(
                    "/api/ocr",
                    data={"image": (image_bytes, filename)},
                    content_type="multipart/form-data",
                )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(
                response.get_json()["fields"],
                {"units": "245", "amount": "1820.50", "period": "May 2026", "tariff": "8.50"},
            )
            ocr.assert_called_once()

    def test_missing_tesseract_returns_actionable_error(self):
        image = Image.new("RGB", (40, 40), "white")
        image_bytes = BytesIO()
        image.save(image_bytes, format="PNG")
        image_bytes.seek(0)
        with patch("app.pytesseract.image_to_string", side_effect=TesseractNotFoundError()):
            response = self.app.post(
                "/api/ocr",
                data={"image": (image_bytes, "bill.png")},
                content_type="multipart/form-data",
            )
        self.assertEqual(response.status_code, 503)
        self.assertIn("Tesseract OCR is not installed", response.get_json()["error"])

    def test_text_pdf_extracts_fields_without_ocr(self):
        document = fitz.open()
        page = document.new_page()
        page.insert_text(
            (72, 72),
            "Units consumed: 245 kWh\nBilling period: May 2026\n"
            "Total amount: Rs. 1,820.50\nTariff rate: Rs. 8.50 per kWh",
        )
        pdf_bytes = document.tobytes()
        document.close()
        with patch("app.pytesseract.image_to_string") as ocr:
            response = self.app.post(
                "/api/ocr",
                data={"image": (BytesIO(pdf_bytes), "digital-bill.pdf")},
                content_type="multipart/form-data",
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["fields"]["tariff"], "8.50")
        ocr.assert_not_called()

    def test_unreadable_pdf_is_rejected(self):
        response = self.app.post(
            "/api/ocr",
            data={"image": (BytesIO(b"not a pdf"), "electricity-bill.pdf")},
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("not a readable PDF", response.get_json()["error"])

    def test_empty_ocr_result_prompts_manual_entry(self):
        document = fitz.open()
        document.new_page()
        pdf_bytes = document.tobytes()
        document.close()
        with patch("app.pytesseract.image_to_string", return_value=""):
            response = self.app.post(
                "/api/ocr",
                data={"image": (BytesIO(pdf_bytes), "blank-bill.pdf")},
                content_type="multipart/form-data",
            )
        self.assertEqual(response.status_code, 422)
        self.assertIn("No readable text", response.get_json()["error"])

    def test_legacy_bill_table_is_migrated(self):
        legacy_path = Path(self.temp_dir.name) / "legacy.sqlite"
        connection = sqlite3.connect(legacy_path)
        try:
            connection.execute(
                """CREATE TABLE bills (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    units REAL NOT NULL,
                    amount REAL NOT NULL,
                    period TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )"""
            )
            connection.execute(
                "INSERT INTO bills (units, amount, period, created_at) VALUES (10, 20, 'April', '2026-04-01')"
            )
            connection.commit()
        finally:
            connection.close()
        migrated_client = create_app(legacy_path).test_client()
        bill = migrated_client.get("/api/bills").get_json()[0]
        self.assertEqual(bill["period"], "April")
        self.assertIsNone(bill["tariff"])

    def test_appliance_create_and_delete(self):
        created = self.app.post(
            "/api/appliances",
            json={"name": "Ceiling fan", "wattage": 70, "quantity": 2, "hours_per_day": 8},
        )
        self.assertEqual(created.status_code, 201)
        appliance_id = created.get_json()["id"]
        self.assertEqual(self.app.delete(f"/api/appliances/{appliance_id}").status_code, 204)
        self.assertEqual(self.app.get("/api/appliances").get_json(), [])

    def test_bill_field_extraction(self):
        fields = extract_bill_fields(
            "Units Consumed: 245 kWh\nBilling period: 01/05/2026 to 31/05/2026\n"
            "Total Amount: Rs. 1,820.50\nTariff rate: Rs. 8.50 per kWh"
        )
        self.assertEqual(
            fields,
            {"units": "245", "amount": "1820.50", "period": "01/05/2026 – 31/05/2026", "tariff": "8.50"},
        )
        tariff_only = extract_bill_fields("Units consumed: 245 kWh\nTariff rate: Rs. 8.50 per kWh")
        self.assertEqual(tariff_only["amount"], "")


if __name__ == "__main__":
    unittest.main()
