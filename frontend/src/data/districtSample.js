import nfhs5Up from "./nfhs5Up.json";

export const referencePeriod = "2019-21";
export const indicators = [
  { key: "institutional_delivery", name: "Institutional births", unit: "%", direction: "higher", source: "NFHS-5 India District Factsheet" },
  { key: "immunization", name: "Children fully vaccinated (12-23 months)", unit: "%", direction: "higher", source: "NFHS-5 India District Factsheet" },
  { key: "stunting", name: "Children under 5 who are stunted", unit: "%", direction: "lower", source: "NFHS-5 India District Factsheet" },
  { key: "maternal_anemia", name: "Women age 15-49 with anaemia", unit: "%", direction: "lower", source: "NFHS-5 India District Factsheet" },
];

export const districtNames = [
  "Agra", "Aligarh", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Ayodhya", "Azamgarh", "Baghpat", "Bahraich",
  "Ballia", "Balrampur", "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor", "Budaun", "Bulandshahr",
  "Chandauli", "Chitrakoot", "Deoria", "Etah", "Etawah", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad",
  "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur", "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi",
  "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", "Kushinagar", "Lakhimpur Kheri", "Lalitpur", "Lucknow", "Maharajganj",
  "Mahoba", "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh",
  "Prayagraj", "Raebareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur", "Shamli", "Shravasti", "Siddharthnagar",
  "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi",
];

const sourceRows = new Map(nfhs5Up.map((row) => [String(row.district).trim().toLocaleLowerCase(), row]));

export const districts = districtNames.map((name, index) => {
  const source = sourceRows.get(name.toLocaleLowerCase());
  return {
    name,
    state: "Uttar Pradesh",
    code: `UP-${String(index + 1).padStart(3, "0")}`,
    values: Object.fromEntries(indicators.map((indicator) => [indicator.key, source?.[indicator.key] ?? null])),
    nfhs5Available: Boolean(source),
    nfhs5Year: source?.year ?? referencePeriod,
    nfhs5Source: source?.source ?? "NFHS-5 India District Factsheet",
    nfhs5SourceDistrict: source?.source_district_name ?? null,
    nfhs5Indicators: source?.indicators ?? [],
  };
});

export function normalize(value, indicator) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const values = districts.map((district) => district.values[indicator.key]).filter((item) => item != null && Number.isFinite(Number(item)));
  if (!values.length) return null;
  const min = Math.min(...values), max = Math.max(...values);
  if (min === max) return 50;
  const score = ((Number(value) - min) / (max - min)) * 100;
  return Math.round(indicator.direction === "lower" ? 100 - score : score);
}

// Equal-weight, peer-relative summary of the four displayed health measures.
// It is not an official index and requires all four measures to be available.
export function healthScore(district) {
  const scores = indicators.map((indicator) => normalize(district?.values[indicator.key], indicator));
  if (scores.some((score) => score == null)) return null;
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}
