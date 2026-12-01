"""Fetch the official NFHS-5 district factsheet API and create dashboard data.

Set DATA_GOV_IN_API_KEY in the environment or the project .env file before
running this script. The key is never printed. The API's sample key is rate
limited and should not be used for a full import.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any


RESOURCE_ID = "cf80173e-fece-439d-a0b1-6e9cb510593d"
API_URL = f"https://api.data.gov.in/resource/{RESOURCE_ID}"
PAGE_SIZE = 10  # The public API page documents a maximum of ten per request.
SOURCE = "data.gov.in / Ministry of Health and Family Welfare / NFHS-5"
YEAR = "2019-21"

UP_DISTRICTS = {
    "agra", "aligarh", "ambedkar nagar", "amethi", "amroha", "auraiya",
    "ayodhya", "azamgarh", "baghpat", "bahraich", "ballia", "balrampur",
    "banda", "barabanki", "bareilly", "basti", "bhadohi", "bijnor",
    "budaun", "bulandshahr", "chandauli", "chitrakoot", "deoria", "etah",
    "etawah", "farrukhabad", "fatehpur", "firozabad", "gautam buddha nagar",
    "ghaziabad", "ghazipur", "gonda", "gorakhpur", "hamirpur", "hapur",
    "hardoi", "hathras", "jalaun", "jaunpur", "jhansi", "kannauj",
    "kanpur dehat", "kanpur nagar", "kasganj", "kaushambi", "kushinagar",
    "lakhimpur kheri", "lalitpur", "lucknow", "maharajganj", "mahoba",
    "mainpuri", "mathura", "mau", "meerut", "mirzapur", "moradabad",
    "muzaffarnagar", "pilibhit", "pratapgarh", "prayagraj", "raebareli",
    "rampur", "saharanpur", "sambhal", "sant kabir nagar", "shahjahanpur",
    "shamli", "shravasti", "siddharthnagar", "sitapur", "sonbhadra",
    "sultanpur", "unnao", "varanasi",
}

DISTRICT_ALIASES = {
    "allahabad": "prayagraj",
    "faizabad": "ayodhya",
    "jyotiba phule nagar": "amroha",
    "kanshiram nagar": "kasganj",
    "rae bareli": "raebareli",
    "raebareli": "raebareli",
    "sant ravidas nagar": "bhadohi",
    "mahrajganj": "maharajganj",
    "kheri": "lakhimpur kheri",
}

INDICATORS = {
    "institutional_delivery": ("institutional delivery", "institutional births", "births in health facility", "institutional deliveries"),
    "immunization": ("full immunization", "fully vaccinated", "fully immunized"),
    "stunting": ("stunted", "stunting"),
    "maternal_anemia": ("women age 15-49 with any anaemia", "women age 15-49 with any anemia", "women age 15-49 years who are anaemic", "women age 15-49 years who are anemic", "women with anaemia", "women with anemia"),
}


def compact(value: Any) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(value).casefold()).strip()


def find_key(record: dict[str, Any], *needles: str) -> str | None:
    exact = {" ".join(compact(key).split()): key for key in record}
    for candidate in needles:
        if compact(candidate) in exact:
            return exact[compact(candidate)]
    for key in record:
        name = compact(key)
        if any(compact(needle) in name for needle in needles):
            return key
    return None


def numeric(value: Any) -> float | None:
    if value is None:
        return None
    text = str(value).strip().replace(",", "").replace("%", "")
    if not text or text.casefold() in {"na", "n a", "null", "-", "--", "*", "not available"}:
        return None
    match = re.search(r"-?\d+(?:\.\d+)?", text)
    return float(match.group()) if match else None


def canonical_district(value: Any) -> str | None:
    original = " ".join(str(value).strip().split())
    key = compact(original)
    key = DISTRICT_ALIASES.get(key, key)
    return key.title() if key in UP_DISTRICTS else None


def load_api_key() -> str:
    """Read the key from the environment first, then the project .env file."""
    api_key = os.environ.get("DATA_GOV_IN_API_KEY", "").strip()
    if api_key:
        return api_key
    env_path = Path(__file__).resolve().parents[1] / ".env"
    try:
        lines = env_path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return ""
    for line in lines:
        name, separator, value = line.partition("=")
        if separator and name.strip() == "DATA_GOV_IN_API_KEY":
            return value.strip().strip("\"'")
    return ""


def fetch_records(api_key: str) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    records: list[dict[str, Any]] = []
    offset = 0
    metadata: dict[str, Any] = {}
    while True:
        query = urllib.parse.urlencode({
            "api-key": api_key,
            "format": "json",
            "offset": offset,
            "limit": PAGE_SIZE,
        })
        request = urllib.request.Request(
            f"{API_URL}?{query}",
            headers={"User-Agent": "DHDAD-NFHS5-import/1.0", "Accept": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                payload = json.loads(response.read().decode("utf-8-sig"))
        except urllib.error.HTTPError as error:
            # Do not print the request URL; it contains the private API key.
            raise RuntimeError(f"data.gov.in API returned HTTP {error.code}. Check the API key and rate limit.") from None
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            raise RuntimeError(f"Could not read a valid API response ({type(error).__name__}).") from None

        if not isinstance(payload, dict):
            raise RuntimeError("Unexpected API response: expected a JSON object.")
        if not records:
            metadata = {key: value for key, value in payload.items() if key != "records"}
        page = payload.get("records")
        if not isinstance(page, list):
            # Some OGD responses use `data` for the record array.
            page = payload.get("data")
        if not isinstance(page, list):
            message = payload.get("message") or payload.get("error") or "No records array was returned."
            raise RuntimeError(f"API response did not contain records: {str(message)[:250]}")
        if not page:
            break
        if not all(isinstance(row, dict) for row in page):
            raise RuntimeError("Unexpected API schema: each record must be a JSON object.")
        records.extend(page)
        offset += len(page)
        try:
            total = int(payload["total"]) if payload.get("total") is not None else None
        except (TypeError, ValueError):
            total = None
        print(f"Fetched {len(records)} records" + (f" of {total}" if total is not None else ""))
        if len(page) < PAGE_SIZE or (total is not None and offset >= total):
            break
        time.sleep(1)
    return records, metadata


def to_dashboard_rows(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not records:
        return []
    first = records[0]
    district_key = find_key(first, "district name", "district")
    state_key = find_key(first, "state/ut", "state ut", "state name", "state")
    if not district_key or not state_key:
        raise RuntimeError("Could not identify district/state columns in the API response. Raw files were saved for inspection.")

    indicator_keys: dict[str, str | None] = {}
    for key, phrases in INDICATORS.items():
        indicator_keys[key] = next((find_key(first, phrase) for phrase in phrases if find_key(first, phrase)), None)

    up_rows: dict[str, dict[str, Any]] = {}
    for record in records:
        state = compact(record.get(state_key, ""))
        if state not in {"uttar pradesh", "up"}:
            continue
        district = canonical_district(record.get(district_key, ""))
        if not district:
            continue
        row: dict[str, Any] = {
            "district": district,
            "state": "Uttar Pradesh",
            "year": YEAR,
            "source": SOURCE,
        }
        for key, column in indicator_keys.items():
            row[key] = numeric(record.get(column)) if column else None
        # Keep duplicate district observations out of the final data. A duplicate
        # needs a verified boundary crosswalk instead of an arbitrary last-write.
        if district in up_rows:
            raise RuntimeError(f"Multiple API rows map to {district}; review district boundary/name changes before importing.")
        up_rows[district] = row
    return sorted(up_rows.values(), key=lambda row: row["district"].casefold())


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path("data/raw"))
    args = parser.parse_args()
    api_key = load_api_key()
    if not api_key:
        print("Set DATA_GOV_IN_API_KEY in the environment or project .env file. The sample key shown on the portal is rate limited.", file=sys.stderr)
        return 2

    args.output_dir.mkdir(parents=True, exist_ok=True)
    try:
        records, metadata = fetch_records(api_key)
        if not records:
            raise RuntimeError("The API returned no records.")
        raw_path = args.output_dir / "nfhs5_india_raw.json"
        raw_path.write_text(json.dumps({"metadata": metadata, "records": records}, ensure_ascii=False, indent=2), encoding="utf-8")

        csv_path = args.output_dir / "nfhs5_india_raw.csv"
        with csv_path.open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=list(records[0].keys()), extrasaction="ignore")
            writer.writeheader()
            writer.writerows(records)

        up_rows = to_dashboard_rows(records)
        if not up_rows:
            raise RuntimeError("Downloaded data, but no Uttar Pradesh district rows could be matched. Inspect the saved raw files; no dashboard data was generated.")
        available_indicators = [key for key in INDICATORS if any(row.get(key) is not None for row in up_rows)]
        if not available_indicators:
            raise RuntimeError("Downloaded raw data, but none of the configured NFHS-5 indicator columns matched. Raw files were saved; no dashboard data was generated.")
        processed_path = args.output_dir.parent / "processed" / "nfhs5_up.csv"
        processed_path.parent.mkdir(parents=True, exist_ok=True)
        with processed_path.open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=["district", "state", "year", *INDICATORS.keys(), "source"])
            writer.writeheader()
            writer.writerows(up_rows)
        frontend_path = Path("frontend/src/data/nfhs5Up.json")
        backend_path = Path("backend/accounts/data/nfhs5Up.json")
        full_workbook = Path("data/processed/nfhs5_up_full.csv")
        if full_workbook.exists():
            print("Retained the full workbook import; API refresh did not replace its 107 source indicators.")
        else:
            if frontend_path.parent.exists():
                frontend_path.write_text(json.dumps(up_rows, ensure_ascii=False, indent=2), encoding="utf-8")
            if backend_path.parent.exists():
                backend_path.write_text(json.dumps(up_rows, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Saved raw dataset: {raw_path}")
        print(f"Saved UP indicator file: {processed_path} ({len(up_rows)} matched districts)")
        if full_workbook.exists():
            pass
        elif frontend_path.parent.exists():
            print(f"Saved React dashboard data: {frontend_path}")
        if full_workbook.exists():
            pass
        elif backend_path.parent.exists():
            print(f"Saved Django API data: {backend_path}")
        missing = sorted(UP_DISTRICTS - {row["district"].casefold() for row in up_rows})
        if missing:
            print(f"No source row matched {len(missing)} current UP districts: {', '.join(missing)}")
        absent_indicators = [key for key, column in ((key, find_key(records[0], *phrases)) for key, phrases in INDICATORS.items()) if column is None]
        if absent_indicators:
            print(f"Indicator columns not found and left blank: {', '.join(absent_indicators)}")
        return 0
    except RuntimeError as error:
        print(str(error), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
