"""Import the Uttar Pradesh district rows from the supplied NFHS-5 XLS file."""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path
from typing import Any

import xlrd


SOURCE = "NFHS-5 India District Factsheet, 2019-21"
PERIOD = "2019-21"
ROOT = Path(__file__).resolve().parents[1]
EXPECTED_DISTRICTS = {
    "Agra", "Aligarh", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya",
    "Ayodhya", "Azamgarh", "Baghpat", "Bahraich", "Ballia", "Balrampur",
    "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor",
    "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah",
    "Etawah", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar",
    "Ghaziabad", "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur",
    "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi", "Kannauj",
    "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", "Kushinagar",
    "Lakhimpur Kheri", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba",
    "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad",
    "Muzaffarnagar", "Pilibhit", "Pratapgarh", "Prayagraj", "Raebareli",
    "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur",
    "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra",
    "Sultanpur", "Unnao", "Varanasi",
}
ALIASES = {
    "jyotiba phule nagar": "Amroha",
    "mahamaya nagar": "Hathras",
    "kheri": "Lakhimpur Kheri",
    "allahabad": "Prayagraj",
    "bara banki": "Barabanki",
    "faizabad": "Ayodhya",
    "shrawasti": "Shravasti",
    "mahrajganj": "Maharajganj",
    "sant ravidas nagar bhadohi": "Bhadohi",
    "kanshiram nagar": "Kasganj",
    "rae bareli": "Raebareli",
}
CANONICAL_HEADERS = {
    "institutional_delivery": "Institutional births (in the 5 years before the survey) (%)",
    "immunization": "Children age 12-23 months fully vaccinated based on information from either vaccination card or mother's recall11 (%)",
    "stunting": "Children under 5 years who are stunted (height-for-age)18 (%)",
    "maternal_anemia": "All women age 15-49 years who are anaemic22 (%)",
}


def normalize_name(value: Any) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(value).casefold()).strip()


def canonical_district(source_name: Any) -> str | None:
    key = normalize_name(source_name)
    if key in ALIASES:
        return ALIASES[key]
    return next((name for name in EXPECTED_DISTRICTS if normalize_name(name) == key), None)


def raw_text(value: Any) -> str:
    if value is None or value == "":
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def numeric_value(value: Any) -> float | int | None:
    if value is None or str(value).strip().casefold() in {"", "-", "--", "na", "n a", "null"}:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return int(number) if number.is_integer() else number


def unit_for(header: str) -> str:
    folded = header.casefold()
    if "(%)" in folded:
        return "%"
    if "(rs.)" in folded or "(rs)" in folded:
        return "INR"
    if "females per 1,000 males" in folded:
        return "females per 1,000 males"
    if "per 1,000" in folded:
        return "per 1,000"
    if "surveyed" in folded or "interviewed" in folded:
        return "people/households"
    return "source unit not specified"


def cleaned_value(value: Any, unit: str) -> float | int | None:
    number = numeric_value(value)
    if unit == "%" and number is not None and not 0 <= number <= 100:
        return None
    return number


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "workbook",
        nargs="?",
        type=Path,
        default=Path.home() / "Downloads" / "NFHS_5_India_Districts_Factsheet_Data.xls",
        help="Source XLS workbook (defaults to the file in Downloads)",
    )
    parser.add_argument("--output-dir", type=Path, default=ROOT / "data" / "processed")
    args = parser.parse_args()
    if not args.workbook.is_file():
        print(f"Workbook not found: {args.workbook}", file=sys.stderr)
        return 2

    workbook = xlrd.open_workbook(str(args.workbook), on_demand=True)
    sheet = workbook.sheet_by_index(0)
    headers = [str(sheet.cell_value(0, col)).strip() for col in range(sheet.ncols)]
    if len(headers) < 3 or headers[0].casefold() != "district names" or headers[1].casefold() != "state/ut":
        print("Unexpected workbook schema: expected District Names and State/UT columns first.", file=sys.stderr)
        return 1
    header_index = {header: index for index, header in enumerate(headers)}
    missing_headers = [header for header in CANONICAL_HEADERS.values() if header not in header_index]
    if missing_headers:
        print(f"Expected NFHS-5 fields missing from workbook: {missing_headers}", file=sys.stderr)
        return 1

    matched: dict[str, tuple[str, list[Any]]] = {}
    for row_index in range(1, sheet.nrows):
        row = [sheet.cell_value(row_index, col) for col in range(sheet.ncols)]
        if normalize_name(row[1]) not in {"uttar pradesh", "up"}:
            continue
        name = canonical_district(row[0])
        if not name:
            continue
        if name in matched:
            print(f"Duplicate source rows map to {name}; stopping instead of choosing one.", file=sys.stderr)
            return 1
        matched[name] = (str(row[0]).strip(), row)

    if not matched:
        print("No Uttar Pradesh district records were found in the workbook.", file=sys.stderr)
        return 1

    args.output_dir.mkdir(parents=True, exist_ok=True)
    full_path = args.output_dir / "nfhs5_up_full.csv"
    with full_path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=[*headers, "Dashboard district"], extrasaction="ignore")
        writer.writeheader()
        for district in sorted(matched, key=str.casefold):
            source_name, row = matched[district]
            record = {headers[col]: raw_text(row[col]) for col in range(sheet.ncols)}
            record["Dashboard district"] = district
            writer.writerow(record)

    long_path = args.output_dir / "nfhs5_up_long.csv"
    observations: list[dict[str, Any]] = []
    canonical_rows: dict[str, dict[str, Any]] = {}
    invalid_percent_values = 0
    for district in sorted(EXPECTED_DISTRICTS, key=str.casefold):
        source_name, row = matched.get(district, ("", [None] * sheet.ncols))
        record: dict[str, Any] = {
            "district": district,
            "state": "Uttar Pradesh",
            "year": PERIOD,
            "source_district_name": source_name or None,
            "source": SOURCE,
        }
        for key, header in CANONICAL_HEADERS.items():
            source_value = row[header_index[header]]
            unit = unit_for(header)
            value = cleaned_value(source_value, unit)
            if source_value not in (None, "") and unit == "%" and numeric_value(source_value) is not None and value is None:
                invalid_percent_values += 1
            record[key] = value
        canonical_rows[district] = record

        if district not in matched:
            continue
        for col, header in enumerate(headers[2:], start=2):
            unit = unit_for(header)
            source_value = row[col]
            value = cleaned_value(source_value, unit)
            if source_value not in (None, "") and unit == "%" and numeric_value(source_value) is not None and value is None:
                invalid_percent_values += 1
            observations.append({
                "district": district,
                "state": "Uttar Pradesh",
                "year": PERIOD,
                "indicator": header,
                "unit": unit,
                "value": value,
                "raw_value": raw_text(source_value) or None,
                "source": SOURCE,
            })

    with long_path.open("w", encoding="utf-8-sig", newline="") as stream:
        fields = ["district", "state", "year", "indicator", "unit", "value", "raw_value", "source"]
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(observations)

    canonical_path = args.output_dir / "nfhs5_up.csv"
    canonical_fields = ["district", "state", "year", "source_district_name", *CANONICAL_HEADERS.keys(), "source"]
    canonical_list = [canonical_rows[name] for name in sorted(EXPECTED_DISTRICTS, key=str.casefold)]
    with canonical_path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=canonical_fields)
        writer.writeheader()
        writer.writerows(canonical_list)

    json_payload = []
    for district in sorted(EXPECTED_DISTRICTS, key=str.casefold):
        observations_for_district = [item for item in observations if item["district"] == district]
        json_payload.append({
            **canonical_rows[district],
            "indicators": [
                {"name": item["indicator"], "unit": item["unit"], "value": item["value"], "rawValue": item["raw_value"]}
                for item in observations_for_district
            ],
        })
    json_text = json.dumps(json_payload, ensure_ascii=False, separators=(",", ":"))
    for relative_path in (Path("frontend/src/data/nfhs5Up.json"), Path("backend/accounts/data/nfhs5Up.json")):
        destination = ROOT / relative_path
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(json_text, encoding="utf-8")

    missing_districts = sorted(EXPECTED_DISTRICTS - matched.keys(), key=str.casefold)
    print(f"Matched {len(matched)} of {len(EXPECTED_DISTRICTS)} Uttar Pradesh districts.")
    print(f"Saved complete UP source columns: {full_path}")
    print(f"Saved all {len(observations):,} district-indicator observations: {long_path}")
    print(f"Saved dashboard-ready health indicators: {canonical_path}")
    if missing_districts:
        print("No source match (left blank): " + ", ".join(missing_districts))
    if invalid_percent_values:
        print(f"Flagged {invalid_percent_values} out-of-range percentage values as missing in normalized outputs; raw values remain in the full CSV.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
