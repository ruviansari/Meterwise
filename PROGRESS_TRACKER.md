# PG Electricity Calculator — Progress Tracker

## Project baseline

- Frontend: React 19.3.1 + Vite 8.4.0, installed dependencies present; current UI is the Vite starter.
- Backend: Django 6.1.3, Django REST Framework 3.18.3, django-cors-headers 4.9.0, Pillow 13.0.0.
- Python: 3.12.10 in `backend\venv`; Node.js: 24.21.0; npm: 11.19.0.
- Database: SQLite configured; the existing database file is empty.
- Baseline Django system check passes.
- Missing dependencies to add: Tailwind CSS for the dashboard, RapidOCR for local OCR, and ReportLab for PDF receipts.

## Implementation plan

1. **Phase 1 — Analyze and plan**
   - Inspect the project structure, runtime versions, manifests, installed packages, and existing Django configuration.
   - Preserve the existing Vite and Django setup.
   - Add this tracker and root setup documentation.
2. **Phase 2 — Frontend**
   - Replace only the starter UI with a responsive Tailwind dashboard.
   - Add two meter-photo uploads/previews, OCR suggestions with explicit review, editable readings, billing month/rate/tenant/PG/room fields, bill calculation, receipt preview, PDF/print actions, rate updates, and bill history.
   - Connect the UI to the backend and report API errors visibly.
3. **Phase 3 — Backend**
   - Add a Django billing app and REST endpoints for OCR, calculation, saving/listing/deleting bills, rate management, and PDF receipt generation.
   - Keep SQLite and use Django migrations.
4. **Phase 4 — OCR**
   - Implement a separate RapidOCR service and an upload API for meter photos.
   - Filter likely identifiers/labels and return candidates with confidence and review status; never silently treat low-confidence OCR as a confirmed reading.
5. **Phase 5 — Calculations**
   - Validate required non-negative decimal readings and a positive decimal rate.
   - Reject current readings below previous readings.
   - Calculate units and amount with Python `Decimal`.
6. **Phase 6 — Receipt**
   - Generate a downloadable PDF with PG/room/tenant, billing dates, readings, units, rate, and total; include meter images where practical.
7. **Phase 7 — Testing**
   - Add focused API/service tests for the ₹8 × 100 = ₹800 example, decimal inputs, invalid values, OCR failure handling, PDF output, and bill persistence/history.
   - Run backend checks/tests and frontend lint/build.
8. **Phase 8 — Final verification**
   - Apply migrations, start Django and Vite, verify API health and the bill workflow, and update this tracker with results and run instructions.

## Status

| Phase | Status | Notes |
|---|---|---|
| 1 — Analyze and plan | Complete | Structure, manifests, versions, installed packages, and Django baseline inspected; plan and setup docs added before code changes. |
| 2 — Frontend | Complete | Responsive React dashboard, Tailwind/Vite integration, explicit Upload photo and Take photo actions, live in-page camera preview/capture using the rear camera where available, device-camera/upload fallback, full-photo previews/lightbox, framing/focus/light guidance, OCR-starts-on-upload, large detected-reading labels, automatic calculation at 90%+ OCR confidence, conditional correction fields for unclear or inconsistent OCR, receipt/history/API actions, meter-shaped brand mark, and hover polish implemented. Refreshed the dashboard with a professional ink-and-teal property-operations theme, clearer typography, high-contrast navigation, and refined cards/forms. Camera capture was browser-tested with a simulated live stream through photo creation and OCR, and permission-denied fallback controls were verified. Manual reading inputs stay hidden during normal automatic calculations. Increased mobile receipt/summary text and fixed the units summary markup so it wraps without horizontal overflow. Production build and lint pass. |
| 3 — Backend | Complete | Django billing app, SQLite migrations, REST endpoints, CORS, image upload handling, settings, bill CRUD/history, and API error validation implemented. |
| 4 — OCR | Complete | RapidOCR/ONNX Runtime installed and verified; OCR filters numbers near serial/consumer labels, returns confidence/candidates, and requires manual review. Blank-image live API returns manual-entry guidance. |
| 5 — Calculations | Complete | Decimal-based validation and half-up currency rounding; reading confirmation is required for calculate/save. |
| 6 — Receipt | Complete | ReportLab PDF contains property/room/tenant, billing dates, readings, units, rate, total, and compact side-by-side thumbnails for the previous/current meter photos. Receipt preview also displays both uploaded meter thumbnails and reading labels. Open PDF to print navigates directly to the inline PDF in the current tab; unsaved previews do not add a bill to history. |
| 7 — Testing | Complete | 14 Django tests pass, including the ₹800 example, decimal readings/rounding, updated ₹11 and ₹10 rates, invalid values, OCR ambiguity/low confidence, settings, history/delete, saved PDFs embedding both meter images, bill update behavior, and draft PDF generation without saving a bill. Frontend lint/build pass. |
| 8 — Final verification | Complete | Ran Django on `127.0.0.1:8001` and Vite on `127.0.0.1:5173` (port 8000 belonged to another service). Verified API settings, calculation, save/history, PDF, delete, and live OCR fallback. Browser-tested readings 977826 and 28: the app now explains why totals are paused, offers correction fields, and calculates 2 kWh / ₹22 after correcting to 977828 at ₹11. Also verified 100 units calculate to ₹800 at ₹8, ₹1,100 at ₹11, and ₹1,000 at ₹10. Confirmed mobile receipt has no horizontal overflow at 390px. Added `npm run dev:network` and verified the app and Django API work through the LAN IP; draft PDF preview returns `200 application/pdf`, and a mocked mobile UI save submits both readings and both meter photos and refreshes the bill history. Added same-Wi-Fi phone setup and camera/HTTPS guidance to README. Django remains localhost-only; the network-accessible Vite server is for trusted private Wi-Fi only. The real database was not changed during browser save/PDF verification. |
