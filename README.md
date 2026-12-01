# District Development Data Analytics Dashboard

A React + Django prototype based on the project synopsis. The UI includes a five-sector district dashboard, district comparisons, relative composite scoring, rankings, indicator catalog, trend views, and source notes.

## Run locally

1. Backend: `cd backend`, activate the repository `.venv`, install `Django djangorestframework djangorestframework-simplejwt django-cors-headers`, run `python manage.py migrate`, then `python manage.py runserver`.
2. Frontend: in another terminal, `cd frontend`, run `npm install` once and `npm run dev`.
3. Open the Vite URL and create an account or sign in.

## Run the Streamlit version

1. Create/activate a Python environment and install root dependencies: `python -m pip install -r requirements.txt`.
2. Run `streamlit run streamlit_app.py` from the repository root.
3. Open the local URL shown in the terminal.

### Deploy on Streamlit Community Cloud

1. Push the repository to GitHub.
2. In Streamlit Community Cloud, create an app from `viv1k-gautam/district-development-dashboard`, branch `main`, file `streamlit_app.py`.
3. Deploy. The app uses the root `requirements.txt` and needs no secrets.

The Streamlit version is a self-contained dashboard prototype using the same illustrative dataset. It does not use the Django login/API. The existing Render deployment remains separately available.

## Data status

The dashboard lists all 75 Uttar Pradesh districts. The supplied NFHS-5 workbook is now imported for all 75 districts, with 107 source indicators per district (2019-21). Four verified health indicators feed the dashboard cards; the district detail page exposes all source fields. The other four project sectors still need verified datasets, so a five-sector composite score is not produced from health data alone. Do not use old illustrative values or NFHS-5 estimates as current conditions. Internal `UP-LIST-*`/`UP-*` codes are placeholders, not official LGD codes.

### Import the supplied NFHS-5 Excel workbook

The importer reads the 75 Uttar Pradesh rows, reconciles older district names (such as Allahabad/Prayagraj and Faizabad/Ayodhya), keeps the full source columns, and emits a long-format file with all 107 indicators per district. It also creates the four dashboard health measures and JSON data for React and Django.

```powershell
py scripts/import_nfhs5_xls.py "C:\Users\vivek\Downloads\NFHS_5_India_Districts_Factsheet_Data.xls"
```

Outputs are `data/processed/nfhs5_up_full.csv` (all original columns), `data/processed/nfhs5_up_long.csv` (8,025 district-indicator rows), `data/processed/nfhs5_up.csv` (dashboard fields), and the React/Django JSON files. Percentage values outside 0-100 are marked missing in normalized outputs; original source cells remain in the full CSV and `raw_value` column. The workbook importer needs `xlrd`, included in `requirements.txt`.

### Optional: fetch NFHS-5 through the data.gov.in API

The alternate API importer fetches in batches of 10 and needs outbound access to `api.data.gov.in`.

1. Put a data.gov.in API key in the ignored project `.env` file as `DATA_GOV_IN_API_KEY=...` (or set that environment variable in the current terminal). The sample key shown on the API page is rate limited and may not work for a full import.
2. From the repository root in PowerShell, run:

   ```powershell
   py scripts/fetch_nfhs5.py
   ```

3. Restart Streamlit. For the React dashboard, rebuild/redeploy the frontend after the generated `nfhs5Up.json` has been saved.

The API key is read from the environment or ignored local `.env` file and is not included in source control. NFHS-5 is from 2019-21; it does not represent current conditions, and it does not provide the other four project sectors.

Django exposes the imported observations at `GET /api/data/districts/`; filter a single district with `?district=Jaunpur`. The route returns source, reference period, match count, and an `available` flag. It reads the generated source file and does not require database migration.

## Composite Development Index

When source data for all five sectors is available, indicators are min-max normalized across the selected peer set. Higher-is-better indicators use `(x - min) / (max - min) * 100`; lower-is-better indicators reverse the result. Indicator scores are averaged within each sector, and the five sector means have equal weight in the composite. Health-only NFHS data is not used to calculate an incomplete composite score.

## CSV integration contract

The intended long format is `district_code,district,state,year,sector,indicator,value,unit,source,published_at`. A production ETL pipeline still needs source validation, district/LGD code reconciliation, boundary versioning, missing-value rules, outlier review, and auditable ingestion. Forecasting, persistent indicator storage, and official boundary map rendering remain future implementation work.

## Deploy on Render Free

The root `render.yaml` defines the React static site, Django API, and PostgreSQL. Push this repository to GitHub, choose **New + → Blueprint** in Render, select `viv1k-gautam/district-development-dashboard`, review the resources, and apply the Blueprint. Render wires API/CORS URLs and the generated Django secret automatically. The free API may sleep when idle and the free PostgreSQL database expires after 30 days; this is suitable for a demo, not persistent production data. If Render requires payment verification in your workspace, do not add a card unless you choose to accept that requirement.
