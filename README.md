# PG Electricity Meter & Bill Calculator

A React + Vite dashboard backed by Django REST Framework for recording PG electricity meter readings, reviewing OCR suggestions, calculating monthly bills, and downloading receipts. SQLite is used for local development.

## Requirements

- Node.js 20.19+ or 22.12+ and npm (the current project was inspected with Node.js 24.21.0 and npm 11.19.0).
- Python 3.12 (the existing backend virtual environment uses Python 3.12.10).
- Windows PowerShell commands below assume the project folders are named `frontend` and `backend`.

The backend uses RapidOCR/ONNX Runtime for OCR; it does not require the separate Tesseract executable. The OCR model/runtime is installed with the Python dependency. If package installation is blocked by network or platform support, install the Python requirements from the backend virtual environment and check the RapidOCR/ONNX Runtime installation output for the exact unsupported wheel or download failure.

## Install dependencies

```powershell
cd frontend
npm install
cd ..\backend
.\venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Configure and run the backend

From the project root:

```powershell
cd backend
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py runserver
```

The API is available at `http://127.0.0.1:8001/api/`.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/ocr/` | Upload one `image`; returns candidate readings, confidence, and review status. |
| `POST` | `/api/calculate/` | Calculate units and amount from decimal readings and rate; requires `readings_confirmed: true`. |
| `GET`, `POST` | `/api/bills/` | List history or save a bill (multipart form data also accepts meter images). |
| `DELETE` | `/api/bills/<id>/` | Delete a bill and its uploaded images. |
| `GET` | `/api/bills/<id>/receipt/` | Download a PDF receipt. |
| `GET`, `PATCH` | `/api/settings/` | Read or update the PG name and default unit rate. |

## Run the frontend

In a second PowerShell window, from the project root:

```powershell
cd frontend
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The frontend development server proxies API requests to Django.

The frontend proxy targets port `8001`. The Django API intentionally uses this port because another service was already listening on port `8000` during setup.

## Tests and checks

```powershell
cd backend
.\venv\Scripts\python.exe manage.py test
.\venv\Scripts\python.exe manage.py check
cd ..\frontend
npm run lint
npm run build
```

For each previous/current meter photo, choose **Upload photo** or **Take photo**. OCR starts automatically after capture/upload, and the preview shows the entire image without cropping. Frame every meter digit clearly, in focus, and well lit. Readings with less than 90% OCR confidence are not used; retake unclear photos or enter the visible reading in the correction field. If the current reading is below the previous reading, billing pauses and correction fields appear on the photo cards; correct the OCR result before units and the amount can be calculated. Once both readings are valid, the bill is calculated automatically. Review the complete photos, detected digits, and receipt before explicitly saving. Calculations use decimal arithmetic; the current reading must not be less than the previous reading, and the unit rate must be greater than zero.

This starter has no user authentication and is intended for local development; add authentication and production deployment settings before exposing it to an untrusted network.

See [PROGRESS_TRACKER.md](./PROGRESS_TRACKER.md) for the implementation plan and phase status.
