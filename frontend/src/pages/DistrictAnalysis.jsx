import { useState } from "react";
import { useLocation } from "react-router-dom";
import Card from "../components/Card";
import UpDistrictMap from "../components/UpDistrictMap";
import { districts, indicators, healthScore, normalize, referencePeriod } from "../data/districtSample";

const selectClass = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800";
const show = (value, digits = 1) => value == null || !Number.isFinite(Number(value)) ? "No data" : Number(value).toFixed(digits);

function downloadCsv(district) {
  const rows = [
    ["District", "State", "Reference period", "Indicator", "Value", "Unit", "Original source cell", "Source"],
    ...district.nfhs5Indicators.map((item) => [district.name, district.state, referencePeriod, item.name, item.value ?? "", item.unit, item.rawValue ?? "", district.nfhs5Source]),
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${district.name.toLowerCase().replaceAll(" ", "-")}-nfhs5-health.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function DistrictAnalysis() {
  const location = useLocation();
  const [name, setName] = useState(location.state?.district ?? "Jaunpur");
  const district = districts.find((item) => item.name === name) ?? districts[0];
  const score = healthScore(district);
  return <div className="space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-blue-700">Uttar Pradesh health analysis</p><h1 className="text-3xl font-bold">{district.name}</h1><p className="text-slate-500">NFHS-5 district factsheet · Reference period {referencePeriod}</p></div><div className="flex gap-2"><select aria-label="Select district" className={selectClass} value={name} onChange={(event) => setName(event.target.value)}>{districts.map((item) => <option key={item.code} value={item.name}>{item.name}</option>)}</select><button className={`${selectClass} font-semibold text-blue-700`} onClick={() => downloadCsv(district)}>Download health CSV</button></div></header>
    <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"><b>NFHS-5 historical estimates ({referencePeriod}).</b> Values outside a valid percentage range are marked invalid in the normalized table; original cells are retained in the full dataset.</div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><Card><p className="text-sm text-slate-500">Relative health score</p><p className="mt-2 text-3xl font-bold">{show(score)}</p><p className="text-xs text-slate-500">0-100 across UP districts; not an official index</p></Card>{indicators.map((indicator)=><Card key={indicator.key}><p className="text-sm text-slate-500">{indicator.name}</p><p className="mt-2 text-3xl font-bold">{show(district.values[indicator.key])}<small className="ml-1 text-base font-normal">{indicator.unit}</small></p><p className="text-xs text-slate-500">{indicator.direction === "higher" ? "Higher is better" : "Lower is better"}</p></Card>)}</div>
    <Card title={`${district.name} on the Uttar Pradesh map`} subtitle="Click another district to switch the health analysis."><UpDistrictMap selectedDistrict={district.name} onSelect={setName} height={380}/></Card>
    <Card title="Core health indicators"><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr>{["Indicator","NFHS-5 value","Unit","UP-relative score","Preferred direction"].map((heading)=><th className="p-3" key={heading}>{heading}</th>)}</tr></thead><tbody>{indicators.map((indicator)=><tr className="border-b border-slate-100" key={indicator.key}><td className="p-3 font-medium">{indicator.name}</td><td className="p-3">{show(district.values[indicator.key])}</td><td className="p-3">{indicator.unit}</td><td className="p-3">{show(normalize(district.values[indicator.key],indicator),0)}</td><td className="p-3">{indicator.direction === "higher" ? "Higher is better" : "Lower is better"}</td></tr>)}</tbody></table></div></Card>
    <Card title={`All ${district.nfhs5Indicators.length} NFHS-5 health factsheet fields`}><p className="mb-3 text-sm text-slate-500">Full district source data for 2019-21. Missing or out-of-range percentages are identified; use the original source value column for review.</p><div className="max-h-[36rem] overflow-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th className="p-3">Source indicator</th><th className="p-3">Value</th><th className="p-3">Unit</th></tr></thead><tbody>{district.nfhs5Indicators.map((item,index)=><tr className="border-b border-slate-100" key={`${item.name}-${index}`}><td className="p-3">{item.name}</td><td className="p-3">{item.value==null?(item.rawValue==null?"Not reported":`Invalid percentage (${item.rawValue})`):Number(item.value).toLocaleString("en-IN",{maximumFractionDigits:2})}</td><td className="p-3">{item.unit}</td></tr>)}</tbody></table></div></Card>
  </div>;
}
