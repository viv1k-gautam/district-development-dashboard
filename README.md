# Uttar Pradesh District Health Analytics

A React + Django dashboard and a Streamlit dashboard for NFHS-5 health indicators across all 75 Uttar Pradesh districts. It contains health data only; no education, agriculture, infrastructure, or economy indicators are included.

## Data included

- NFHS-5 reference period: 2019-21.
- 75 Uttar Pradesh districts, matched to the current district names.
- 107 factsheet health fields per district (8,025 district-indicator rows).
- Four core measures are used for the relative health score: institutional births, full immunization, child stunting, and anaemia among women ages 15-49.
- Full source columns: `data/processed/nfhs5_up_full.csv`.
- Long-format source data: `data/processed/nfhs5_up_long.csv`.
- Dashboard core measures: `data/processed/nfhs5_up.csv`.

The relative health score min-max normalizes the four core measures across UP districts, reverses the direction for stunting and anaemia, and averages the four results equally. It is descriptive and peer-relative, not an official government index. Values outside 0-100 for percentage fields are blanked in normalized outputs; original source cells remain available for review.

## Run React + Django locally

1. Start Django from `backend`:

   ```powershell
   ..\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000
   ```

2. In another terminal, start the React app:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

3. Open the Vite URL shown in the terminal. The Django data endpoint is `GET /api/data/districts/` and supports `?district=Jaunpur`.

## Run Streamlit

```powershell
python -m pip install -r requirements.txt
streamlit run streamlit_app.py
```

The Health Indicators page shows all 107 factsheet fields and lets you filter and download the Uttar Pradesh data.

## Re-import the supplied workbook

Place the workbook in Downloads, then run from the repository root:

```powershell
py scripts/import_nfhs5_xls.py "C:\Users\vivek\Downloads\NFHS_5_India_Districts_Factsheet_Data.xls"
```

The importer reads only Uttar Pradesh district rows, maps historical district names, and refreshes the processed CSV and React/Django JSON files. It requires `xlrd`, listed in `requirements.txt`.

## Data limits

NFHS-5 reports district estimates from 2019-21, not current-year measurements. The dashboard does not infer trends or forecasts from this single reference period. Internal district codes are local identifiers, not official LGD codes.
