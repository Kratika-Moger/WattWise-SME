# WattWise SME

Season-aware energy intelligence for small businesses. The dashboard combines user-verified electricity bills, appliance-use estimates, and manually selected seasonal guidance. It does not read a live meter or predict savings.

## Requirements

- Python 3.10+
- Node.js 18+
- Tesseract OCR installed on the backend computer and available on `PATH` when running without Docker

### Install Tesseract on Windows

Install the Tesseract OCR engine (for example, the UB Mannheim Windows installer), then open a new terminal and confirm `tesseract --version` works. If it is installed outside `PATH`, set `pytesseract.pytesseract.tesseract_cmd` in `backend/app.py` to its executable location.

## Run locally

Open two terminals in the project folder.

### Terminal 1: Flask API

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe backend\app.py
```

The API starts at `http://127.0.0.1:5000`. SQLite is initialized automatically at `backend\wattwise.db`. To use another database file, set `WATTWISE_DATABASE` before starting Flask. CORS allows `http://localhost:5173`, `http://localhost:3000`, and the existing `http://127.0.0.1:5173` origin by default. Add future frontend origins through the comma-separated `WATTWISE_CORS_ORIGINS` environment variable.

### Terminal 2: React dashboard

```powershell
npm.cmd install
npm.cmd run dev
```

Open the Vite URL printed in the terminal (normally `http://127.0.0.1:5173`). The checked-in `.env.development` points local Vite development at the deployed Render API. To use a local Flask process instead, set `VITE_API_URL=http://127.0.0.1:5000/api` in the shell before starting Vite. Production builds require `VITE_API_URL` to be an absolute HTTPS URL; there is no production localhost fallback.

## Production deployment

### Frontend on Vercel

- Import the project root and select the Vite framework preset.
- Build command: `npm run build`
- Output directory: `dist`
- The production-mode default in `.env.production` sets `VITE_API_URL=https://wattwise-sme.onrender.com/api`. You can also set this build-time variable in Vercel; its value overrides the file. Production builds fail if the URL is missing, not HTTPS, or points to localhost.

### Backend on Render

- Use the Docker runtime for the backend service. Set its root directory to `backend`, Dockerfile path to `Dockerfile`, and Docker build context to `.` (relative to that root). If Render does not let an existing native-runtime service switch to Docker, create a new Docker Web Service from the same repository and branch.
- The `python:3.12-slim` image installs Tesseract OCR and English language data, verifies `tesseract --version` and English OCR during the build, then runs the Flask `app` with Gunicorn. The process binds to `0.0.0.0:$PORT`; Render supplies `PORT` (the image defaults to `10000` for local Docker runs).
- Set the Render health check path to `/api/health`.
- Attach a persistent disk mounted at `/var/data`, then set `WATTWISE_DATABASE=/var/data/wattwise.db`. Render disks require a paid web service, are limited to one service instance, and are not available during builds. The app creates the directory/table as needed and does not replace existing database contents.
- The current Vercel origin `https://watt-wise-sme-8tid.vercel.app` is included in the backend CORS defaults. Add future preview or custom domains through the comma-separated `WATTWISE_CORS_ORIGINS` environment variable. Local development origins remain allowed. Do not use `*`.
- The health endpoint is `GET /api/health`.

The database file inside a container is not durable without the persistent disk. Back up or migrate existing SQLite data separately if it needs to move to Render; the deployment image intentionally excludes local `.db` files.

## Features and data notes

- **Electricity bills:** upload PDF, JPG, or PNG (up to 8 MB; PDFs up to five pages) for text extraction/OCR, review and correct the units, amount, billing period, and optional tariff, then save. Scanned PDFs and images use Tesseract; PDFs with embedded text use that text directly. Password-protected, unreadable, unsupported, or oversized files show an error. If OCR is unavailable or misses a value, enter the bill manually. Saved bill details update the dashboard and are stored in SQLite; existing databases automatically add the optional tariff column.
- **Seasons:** select Summer, Monsoon, Winter, Spring, Autumn, or Other in Seasonal Energy Settings. The selection is saved in SQLite, restored on refresh, and used to tailor appliance and energy-saving recommendations. Seasons are never inferred from weather or location; guidance is practical advice, not a usage forecast.
- **Appliances:** add wattage, quantity, and daily operating hours. The monthly estimate uses a 30-day month: `watts × quantity × hours/day × 30 ÷ 1,000`. Estimated cost is that result multiplied by the tariff entered in the dashboard. Appliance records are stored in SQLite and are kept distinct from bill readings.
- **Dashboard:** monthly consumption defaults to a clearly labelled illustrative demo profile until a bill is saved; saved bills replace it in the monthly chart. Daily and weekly views remain labelled demo profiles because the app does not collect interval meter data. The appliance breakdown uses saved appliance estimates when available, otherwise clearly labelled example data. The demo efficiency score is illustrative only; actual accounts are marked “Not scored” because no business-specific benchmark is available.
- **Bill analysis:** total consumption and bill amount sum all saved bills; average cost per kWh is total bill amount divided by total units. Monthly and yearly charts group bills only when their entered billing period includes a readable month and year. Month-over-month change requires two distinct dated months. When that history is unavailable, the charts and comparison use explicitly labelled demo data and are not compared to actual bills.
- **Consumption prediction:** the next-month estimate uses a simple linear trend over up to the six latest distinct dated bill months, and requires at least three. With less history, the chart and estimate use a clearly labelled illustrative six-month demo series instead of mixing sample and actual bills. A high-use warning is shown when the estimate is at least 20% above the average of its latest three history months. The estimated bill uses the latest dated bill tariff, or the weighted average saved bill amount per kWh when no tariff is recorded; for demo forecasts it uses an illustrative ₹8.50/kWh. Predictions and bill amounts are estimates, not guaranteed readings or charges.
- **Wastage estimates:** save shop opening/closing times and combined watts plus after-close hours for lights, fans, AC, and other equipment. Daily kWh is `watts × after-close hours ÷ 1,000`; monthly estimates use a 30-day month. Estimated share compares this with the average of dated bill months, the latest saved bill when periods cannot be grouped, or a clearly labelled 486 kWh/month demo baseline. A 10% share is a transparent rule-of-thumb high-use flag, not a sensor alert. Approximate cost uses the latest bill tariff when available, otherwise the dashboard tariff; potential savings are not guaranteed. Profiles are stored through `/api/wastage-profile`.
- **Solar and battery planning:** monthly use defaults to the average of dated saved bills, the latest verified bill if periods cannot be grouped, or a clearly labelled demo input. Enter roof area, tariff, and optional backup hours plus critical load. Suggested capacity is the lower of `monthly kWh ÷ assumed monthly kWh per kW` and `roof area ÷ assumed area per kW`. Estimated savings value only generation up to entered monthly use at the entered tariff; solar-plus-battery receives no extra bill-savings credit. Battery capacity is a simple `backup hours × critical load kW` estimate. Editable demo assumptions cover installed solar/battery cost, yield, roof-space factor, grid-emissions factor, and system life. Simple payback and lifetime ROI exclude shading, orientation, degradation, financing, subsidies, maintenance, taxes, and fixed charges; emissions offset and savings are estimates, not guaranteed outcomes or installer quotes. Inputs are saved via `/api/solar-profile`.
- **Database:** the API creates `bills`, `appliances`, and `season_settings` tables automatically. API endpoints are under `/api`; `GET /api/health` checks backend availability.

## Test

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s backend -p "test_*.py"
npm.cmd run build
```
