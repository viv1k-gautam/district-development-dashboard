"""Uttar Pradesh district health dashboard powered by NFHS-5."""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import plotly.express as px
import streamlit as st


ROOT = Path(__file__).parent
CORE_PATH = ROOT / "data" / "processed" / "nfhs5_up.csv"
LONG_PATH = ROOT / "data" / "processed" / "nfhs5_up_long.csv"
WIDE_PATH = ROOT / "data" / "processed" / "nfhs5_up_full.csv"
REFERENCE_PERIOD = "2019-21"
INDICATORS = [
    {"key": "institutional_delivery", "name": "Institutional births", "unit": "%", "direction": "higher"},
    {"key": "immunization", "name": "Children fully vaccinated (12-23 months)", "unit": "%", "direction": "higher"},
    {"key": "stunting", "name": "Children under 5 who are stunted", "unit": "%", "direction": "lower"},
    {"key": "maternal_anemia", "name": "Women age 15-49 with anaemia", "unit": "%", "direction": "lower"},
]

st.set_page_config(
    page_title="UP District Health Analytics",
    page_icon="🩺",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_data
def load_core_data(signature: int) -> pd.DataFrame:
    if not CORE_PATH.exists():
        return pd.DataFrame()
    data = pd.read_csv(CORE_PATH)
    for indicator in INDICATORS:
        data[indicator["key"]] = pd.to_numeric(data[indicator["key"]], errors="coerce")
    normalized = {}
    for indicator in INDICATORS:
        key = indicator["key"]
        values = data[key]
        minimum, maximum = values.min(), values.max()
        score = ((values - minimum) / (maximum - minimum) * 100) if pd.notna(minimum) and maximum != minimum else pd.Series(50, index=data.index)
        if indicator["direction"] == "lower":
            score = 100 - score
        normalized[key] = score.clip(0, 100)
    scores = pd.DataFrame(normalized)
    data["Relative health score"] = scores.mean(axis=1)
    data.loc[scores.isna().any(axis=1), "Relative health score"] = None
    data["Health rank"] = data["Relative health score"].rank(method="min", ascending=False).astype("Int64")
    return data


@st.cache_data
def load_long_data(signature: int) -> pd.DataFrame:
    return pd.read_csv(LONG_PATH) if LONG_PATH.exists() else pd.DataFrame()


def mtime_signature(path: Path) -> int:
    return path.stat().st_mtime_ns if path.exists() else 0


DATA = load_core_data(mtime_signature(CORE_PATH))
ALL_SOURCE = load_long_data(mtime_signature(LONG_PATH))
COLORS = ["#155eef", "#22a06b", "#f79009", "#875bf7"]

st.markdown("""
<style>
  .stApp { background: #f4f8ff; }
  [data-testid="stSidebar"] { background: linear-gradient(180deg,#071b36,#0a2b54); }
  [data-testid="stSidebar"] * { color: #f5f8ff; }
  .hero { padding: 1.2rem 1.5rem; border-radius: 18px; color: white;
    background: linear-gradient(110deg,#082f74,#1768d4 65%,#39a3e7); margin-bottom: 1rem; }
  .hero h1 { margin: 0; color: white; font-size: 2.1rem; }
  .hero p { margin: .3rem 0 0; color: #e3efff; }
  .notice { padding: .8rem 1rem; border-left: 4px solid #f79009; border-radius: 8px;
    background: #fff7e7; color: #604100; margin: .5rem 0 1rem; }
  div[data-testid="stMetric"] { background: white; border: 1px solid #deebfb;
    border-radius: 12px; padding: 14px 16px; }
</style>
""", unsafe_allow_html=True)


def show_header(subtitle: str) -> None:
    st.markdown(f'<div class="hero"><h1>UP District Health Analytics</h1><p>{subtitle}</p></div>', unsafe_allow_html=True)
    st.markdown('<div class="notice"><b>Source period:</b> NFHS-5 (2019-21). These are historical district estimates, not current-year measurements.</div>', unsafe_allow_html=True)


def fmt(value: object, unit: str = "") -> str:
    return "No data" if pd.isna(value) else f"{float(value):.1f}{unit}"


def selected_indicator() -> dict[str, str]:
    names = {item["name"]: item for item in INDICATORS}
    name = st.selectbox("Health indicator", list(names))
    return names[name]


if DATA.empty:
    st.error("NFHS-5 district data is missing. Run scripts/import_nfhs5_xls.py to import the workbook.")
    st.stop()

with st.sidebar:
    st.markdown("## 🩺 UP Health")
    st.caption("Uttar Pradesh district health dashboard")
    page = st.radio("Navigate", ["Overview", "Compare districts", "Health indicators", "Health rankings", "Data & sources"], label_visibility="collapsed")
    st.divider()
    st.caption("NFHS-5 • 75 Uttar Pradesh districts • 2019-21")


if page == "Overview":
    show_header("Explore district-level health measures across all 75 Uttar Pradesh districts.")
    district_name = st.selectbox("Select district", DATA["district"].tolist())
    row = DATA.loc[DATA["district"] == district_name].iloc[0]
    score_col, *metric_cols = st.columns(5)
    score_col.metric("Relative health score", fmt(row["Relative health score"], " / 100"), f'UP rank {row["Health rank"]} / 75')
    for column, indicator in zip(metric_cols, INDICATORS):
        column.metric(indicator["name"], fmt(row[indicator["key"]], indicator["unit"]))

    left, right = st.columns([1, 1.25])
    with left:
        st.subheader(f"{district_name} health measures")
        values = pd.DataFrame({"Indicator": [item["name"] for item in INDICATORS], "Value (%)": [row[item["key"]] for item in INDICATORS]})
        fig = px.bar(values, x="Value (%)", y="Indicator", orientation="h", color="Indicator", color_discrete_sequence=COLORS, range_x=[0, 100], text=values["Value (%)"].map(lambda value: fmt(value, "%")))
        fig.update_layout(showlegend=False, height=370, margin=dict(l=8, r=8, t=10, b=10), paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)")
        st.plotly_chart(fig, use_container_width=True)
    with right:
        st.subheader("All 75 UP districts")
        chosen = selected_indicator()
        chart_data = DATA.sort_values(chosen["key"], ascending=chosen["direction"] == "lower")
        fig = px.bar(chart_data, x="district", y=chosen["key"], color=chosen["key"], color_continuous_scale="Blues", range_y=[0, 100], labels={chosen["key"]: f'{chosen["name"]} (%)', "district": "District"})
        fig.update_layout(height=370, margin=dict(l=8, r=8, t=10, b=10), coloraxis_showscale=False, paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)")
        fig.update_xaxes(tickangle=-60)
        st.plotly_chart(fig, use_container_width=True)
    st.caption("Relative health score: average of the four min-max normalized measures, with direction adjusted. It is descriptive, peer-relative, and not an official index.")

elif page == "Compare districts":
    show_header("Compare health indicators between two Uttar Pradesh districts.")
    first_col, second_col = st.columns(2)
    names = DATA["district"].tolist()
    first_name = first_col.selectbox("District 1", names, index=names.index("Jaunpur") if "Jaunpur" in names else 0)
    second_name = second_col.selectbox("District 2", names, index=names.index("Varanasi") if "Varanasi" in names else 1)
    indicator = selected_indicator()
    first = DATA.loc[DATA["district"] == first_name].iloc[0]
    second = DATA.loc[DATA["district"] == second_name].iloc[0]
    c1, c2 = st.columns(2)
    c1.metric(f"{first_name} · {indicator['name']}", fmt(first[indicator["key"]], indicator["unit"]))
    c2.metric(f"{second_name} · {indicator['name']}", fmt(second[indicator["key"]], indicator["unit"]))
    chart_data = pd.DataFrame({"District": [first_name, second_name], "Value (%)": [first[indicator["key"]], second[indicator["key"]]]})
    fig = px.bar(chart_data, x="District", y="Value (%)", color="District", color_discrete_sequence=["#155eef", "#f04452"], range_y=[0, 100], text=chart_data["Value (%)"].map(lambda value: fmt(value, "%")))
    fig.update_layout(showlegend=False, height=360, paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)")
    st.plotly_chart(fig, use_container_width=True)

elif page == "Health indicators":
    show_header("Browse all 107 source health fields for selected UP districts.")
    left, right = st.columns([1, 2])
    selected_district = left.selectbox("District", ["All districts", *DATA["district"].tolist()])
    query = right.text_input("Search indicator name")
    rows = ALL_SOURCE.copy()
    if selected_district != "All districts":
        rows = rows[rows["district"] == selected_district]
    if query:
        rows = rows[rows["indicator"].str.contains(query, case=False, na=False)]
    st.caption(f"{len(rows):,} source rows · NFHS-5 ({REFERENCE_PERIOD}). Original source cells are retained beside normalized values.")
    st.dataframe(rows.rename(columns={"district": "District", "year": "Reference period", "indicator": "Source indicator", "value": "Value", "unit": "Unit", "raw_value": "Original source cell", "source": "Source"}), hide_index=True, use_container_width=True, height=540)
    st.download_button("Download filtered health indicators CSV", rows.to_csv(index=False).encode("utf-8"), "nfhs5_up_health_indicators.csv", "text/csv")
    if WIDE_PATH.exists():
        st.download_button("Download all source columns (75 districts)", WIDE_PATH.read_bytes(), "nfhs5_up_full.csv", "text/csv")

elif page == "Health rankings":
    show_header("Rank all 75 UP districts by a selected health measure.")
    indicator = selected_indicator()
    ranked = DATA.sort_values(indicator["key"], ascending=indicator["direction"] == "lower", na_position="last").copy()
    ranked.insert(0, "Rank", ranked[indicator["key"]].rank(method="min", ascending=indicator["direction"] == "lower").astype("Int64"))
    ranked[indicator["key"]] = ranked[indicator["key"]].round(2)
    st.dataframe(ranked[["Rank", "district", indicator["key"]]].rename(columns={"district": "District", indicator["key"]: f'{indicator["name"]} ({indicator["unit"]})'}), hide_index=True, use_container_width=True, height=600)
    st.download_button("Download health ranking CSV", ranked[["Rank", "district", indicator["key"]]].to_csv(index=False).encode("utf-8"), "up_health_ranking.csv", "text/csv")

else:
    show_header("Review source coverage and health-score methodology.")
    st.subheader("Imported health data")
    st.markdown(f"- **Source:** NFHS-5 India District Factsheet\n- **Reference period:** {REFERENCE_PERIOD}\n- **Coverage:** {DATA['district'].nunique()} Uttar Pradesh districts\n- **Source fields:** 107 health indicators per district\n- **Source records:** {len(ALL_SOURCE):,} district-indicator rows")
    st.subheader("Relative health score")
    st.markdown("Each of the four core measures is min-max normalized across the UP districts. Higher-is-better values retain their direction; lower-is-better values are reversed. The four values receive equal weight. This project summary is peer-relative and is not an official health index.")
    st.subheader("Data cleaning")
    st.markdown("Older NFHS district names were mapped to the current Uttar Pradesh list. Percentages outside 0-100 are blanked in normalized values; their original source cells remain available for audit in the full CSV.")
    st.info("All dashboard data is health-related and limited to Uttar Pradesh. NFHS-5 covers 2019-21 and should not be interpreted as current-year performance.")

st.divider()
st.caption(f"Uttar Pradesh district health dashboard · NFHS-5 · {REFERENCE_PERIOD}")
