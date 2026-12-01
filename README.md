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

The dashboard lists all 75 Uttar Pradesh districts from the [Government of Uttar Pradesh district portal](https://uttarpradesh.s3waas.gov.in/). Indicator values currently exist only as illustrative demonstration data for six districts; the other districts display missing values until verified observations are imported. Internal `UP-LIST-*`/`UP-*` codes are placeholders, not official LGD codes. Do not use sample scores for planning or policy decisions. The source register records candidate datasets only; it does not claim those datasets have been ingested.

### Import NFHS-5 health indicators from data.gov.in

The repository includes a paginated importer for the NFHS-5 district factsheet resource. It fetches in batches of 10, stores the downloaded India response locally under the ignored `data/raw/` folder, and writes matched Uttar Pradesh observations to `data/processed/nfhs5_up.csv`, `frontend/src/data/nfhs5Up.json`, and `backend/accounts/data/nfhs5Up.json`. The dashboards use the imported values for institutional delivery, full immunization, child stunting, and anaemia when present. Districts or indicators that do not match remain blank; the importer does not estimate missing values.

1. Create your own API key in your data.gov.in account. The sample key shown on the API page is rate limited and is not suitable for a full import.
2. From the repository root in PowerShell, set the key for the current terminal session and run the importer:

   ```powershell
   $env:DATA_GOV_IN_API_KEY = "YOUR_PERSONAL_API_KEY"
   py scripts/fetch_nfhs5.py
   ```

3. Restart Streamlit. For the React dashboard, rebuild/redeploy the frontend after the generated `nfhs5Up.json` has been saved.

The importer needs outbound access to `api.data.gov.in`. The API key is read from the environment and is never stored in project files. Review the generated district matches and raw data provenance before committing the processed dashboard data. NFHS-5 is from 2019-21; it does not represent current conditions, and it does not provide the other four project sectors.

Django exposes the imported observations at `GET /api/data/districts/`; filter a single district with `?district=Jaunpur`. The route returns source, reference period, match count, and an `available` flag. It reads the generated source file and does not require database migration.

## Composite Development Index

Indicators are min-max normalized across the six demonstration districts. Higher-is-better indicators use `(x - min) / (max - min) * 100`; lower-is-better indicators reverse the result. Indicator scores are averaged within each sector, and the five sector means have equal weight in the composite. Thus scores and ranks are peer-set dependent, and the result is not an official DDI.

## CSV integration contract

The intended long format is `district_code,district,state,year,sector,indicator,value,unit,source,published_at`. A production ETL pipeline still needs source validation, district/LGD code reconciliation, boundary versioning, missing-value rules, outlier review, and auditable ingestion. Forecasting, persistent indicator storage, and official boundary map rendering remain future implementation work.

## Deploy on Render Free

The root `render.yaml` defines the React static site, Django API, and PostgreSQL. Push this repository to GitHub, choose **New + → Blueprint** in Render, select `viv1k-gautam/district-development-dashboard`, review the resources, and apply the Blueprint. Render wires API/CORS URLs and the generated Django secret automatically. The free API may sleep when idle and the free PostgreSQL database expires after 30 days; this is suitable for a demo, not persistent production data. If Render requires payment verification in your workspace, do not add a card unless you choose to accept that requirement.
