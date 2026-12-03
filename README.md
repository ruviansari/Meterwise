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
| `GET` | `/api/bills/<id>/receipt/` | Download a PDF receipt; add `?inline=1` to open it in a PDF viewer. |
| `POST` | `/api/receipts/preview/` | Generate an inline print-ready PDF for the current unsaved bill and uploaded meter photos. |
| `GET`, `PATCH` | `/api/settings/` | Read or update the PG name and default unit rate. |

## Run the frontend

In a second PowerShell window, from the project root:

```powershell
cd frontend
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The frontend development server proxies API requests to Django.

The frontend proxy targets port `8001`. The Django API intentionally uses this port because another service was already listening on port `8000` during setup.

## Use the portal on a phone on the same Wi-Fi

1. Start Django on the computer with `.\venv\Scripts\python.exe manage.py runserver 127.0.0.1:8001` from `backend`.
2. In another terminal, run `npm run dev:network` from `frontend`.
3. On Windows, run `ipconfig` and note the computer's IPv4 address for the Wi-Fi adapter (for example, `192.168.1.25`).
4. Connect the phone to the same Wi-Fi and open `http://192.168.1.25:5173`, replacing the example address with the computer's IPv4 address. If Windows Firewall prompts, allow Vite on private networks.
5. Optionally add the page to the phone's home screen from the browser menu. It is a shortcut to the running development server, not an offline app.

The Vite server forwards `/api` and `/media` requests to Django on the computer; Django itself stays bound to localhost. Bills and uploaded photos are stored on the computer, so keep both development servers running and do not close the computer while using the portal. On a phone, use **Take photo**; if the browser blocks live camera access over the local HTTP address, choose **Use device camera** in the fallback prompt. Live camera preview requires HTTPS. This development setup is for a trusted private Wi-Fi only: it has no login, and the development server should not be exposed to the public internet. For access outside the home network, deploy the frontend and backend behind HTTPS with production security settings and persistent hosted storage.

## Tests and checks

```powershell
cd backend
.\venv\Scripts\python.exe manage.py test
.\venv\Scripts\python.exe manage.py check
cd ..\frontend
npm run lint
npm run build
```

For each previous/current meter photo, choose **Upload photo** to select an existing image or **Take photo** to open the live camera preview, frame the meter, and capture it directly in the page. The camera asks for browser permission and prefers the rear-facing camera on phones. If live preview is unsupported or permission is unavailable, choose the device-camera fallback or upload a photo. OCR starts automatically after capture/upload, and the preview shows the entire image without cropping. Frame every meter digit clearly, in focus, and well lit. Readings with less than 90% OCR confidence are not used; retake unclear photos or enter the visible reading in the correction field. If the current reading is below the previous reading, billing pauses and correction fields appear on the photo cards. A difference of 1,000× or more also pauses calculation to catch likely OCR digit/serial-number errors; review both photos, then focus and leave each reading field to confirm it or correct any digits. Calculation resumes once both readings are reviewed. Review the complete photos, detected digits, and receipt before explicitly saving. Calculations use decimal arithmetic; the current reading must not be less than the previous reading, and the unit rate must be greater than zero.

The receipt preview shows the PG name, previous/current readings, per-unit rate, total units, total amount, and small thumbnails of both meter photos. Saved PDF receipts include the same bill details and side-by-side previous/current meter photos.

The property name defaults to **Happy Home**. Update the name or unit rate in Bill details and choose **Save property & rate** to keep the settings for future bills.

Use **Open PDF to print** to open the print-ready receipt in the current tab and use the PDF viewer's print or download control. Use the browser's Back button to return to the dashboard. Saved bills open their stored receipt, while an unsaved calculation submits the draft to the preview endpoint without creating a bill-history record. The **Save bill** and **Open PDF to print** actions become available after both meter photos are uploaded, readings are reviewed, and the calculation is ready. A room number is also required; the receipt panel shows what is still needed.

This starter has no user authentication and is intended for local development; add authentication and production deployment settings before exposing it to an untrusted network.

See [PROGRESS_TRACKER.md](./PROGRESS_TRACKER.md) for the implementation plan and phase status.
