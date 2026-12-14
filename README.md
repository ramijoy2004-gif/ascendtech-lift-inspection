# Lift Maintenance Inspection — Ascendtech Ele & Elevator

A single-page form for recording a monthly lift maintenance inspection. It builds a
PDF report in the browser that reproduces the paper *Check List of Monthly
Maintenance Lift*, and downloads it. There is no server, database or login, and
nothing you enter is uploaded.

## Use

Open `index.html` through any static web host, or locally with:

```
python -m http.server 5510
```

then visit <http://localhost:5510>.

Enter the site name, date and technician, tick the completed activities, and press
**GENERATE MAINTENANCE REPORT**. The file downloads as
`Lift_Maintenance_Report_<Site>_<YYYY-MM-DD>.pdf`.

## Deploy (free static hosting)

Live site: <https://ascendtech-lift-inspection.netlify.app> (Netlify project
`ascendtech-lift-inspection`). This folder is linked to it, so after a change run
this from the folder to publish:

```
netlify deploy --prod --dir . --no-build
```

Hidden folders (`.claude`, `.github`, `.netlify`) are not uploaded. There is no build
step, so any static host works: you can drag the folder onto
<https://app.netlify.com/drop>, or push it to GitHub and enable Pages.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `styles/app.css`, `src/app.js` | The web form |
| `src/data.js` | Company details and the 18 checklist items, worded exactly as printed |
| `src/report.js` | PDF layout: columns, row heights and type sizes measured from the paper form |
| `src/logo-data.js`, `assets/logo.png`, `assets/favicon.png` | Logo extracted from the business card |
| `src/fonts-data.js` | FormSans: a renamed Latin subset of Carlito (SIL Open Font License 1.1), metric-compatible with the form's Calibri |
| `vendor/jspdf.umd.min.js` | jsPDF 2.5.2 (MIT), unmodified |
| `tools/` | Scripts to rebuild assets and render sample PDFs |

The checklist keeps the form's own spelling ("opeartion", "incomong", …) on purpose,
so the report matches the paper original. Edit `src/data.js` if you want to change it.

## Maintenance

```
# rebuild logo + font files (needs Python with Pillow, numpy, fontTools)
python tools/build_assets.py --card path/to/business-card.png

# render sample PDFs (filled, minimum, multi-page) with Node
node tools/sample-report.js samples
```
