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

## Composite Development Index

Indicators are min-max normalized across the six demonstration districts. Higher-is-better indicators use `(x - min) / (max - min) * 100`; lower-is-better indicators reverse the result. Indicator scores are averaged within each sector, and the five sector means have equal weight in the composite. Thus scores and ranks are peer-set dependent, and the result is not an official DDI.

## CSV integration contract

The intended long format is `district_code,district,state,year,sector,indicator,value,unit,source,published_at`. A production ETL pipeline still needs source validation, district/LGD code reconciliation, boundary versioning, missing-value rules, outlier review, and auditable ingestion. Forecasting, persistent indicator storage, and official boundary map rendering remain future implementation work.

## Deploy on Render Free

The root `render.yaml` defines the React static site, Django API, and PostgreSQL. Push this repository to GitHub, choose **New + → Blueprint** in Render, select `viv1k-gautam/district-development-dashboard`, review the resources, and apply the Blueprint. Render wires API/CORS URLs and the generated Django secret automatically. The free API may sleep when idle and the free PostgreSQL database expires after 30 days; this is suitable for a demo, not persistent production data. If Render requires payment verification in your workspace, do not add a card unless you choose to accept that requirement.
