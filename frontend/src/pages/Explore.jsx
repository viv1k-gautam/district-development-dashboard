import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Card from "../components/Card";
import UpDistrictMap from "../components/UpDistrictMap";
import { districts, indicators, healthScore, referencePeriod } from "../data/districtSample";

const box = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm";
const fmt = (value) => value == null || !Number.isFinite(Number(value)) ? "No data" : Number(value).toFixed(1);
const sourceIndicators = districts[0]?.nfhs5Indicators ?? [];

function Compare() {
  const [firstName, setFirstName] = useState("Jaunpur");
  const [secondName, setSecondName] = useState("Varanasi");
  const [search, setSearch] = useState("");
  const [indicatorName, setIndicatorName] = useState(() => sourceIndicators.find((item)=>item.name.toLowerCase().includes("institutional births"))?.name ?? sourceIndicators[0]?.name ?? "");
  const first = districts.find((district) => district.name === firstName) ?? districts[0];
  const second = districts.find((district) => district.name === secondName) ?? districts[1];
  const shownIndicators = sourceIndicators.filter((item)=>item.name.toLowerCase().includes(search.toLowerCase()));
  const indicator = shownIndicators.find((item)=>item.name===indicatorName) ?? shownIndicators[0];
  const firstValue = indicator && first.nfhs5Indicators.find((item)=>item.name===indicator.name);
  const secondValue = indicator && second.nfhs5Indicators.find((item)=>item.name===indicator.name);
  const valueText = (item) => item?.value == null ? (item?.rawValue == null ? "No data" : `Invalid source value (${item.rawValue})`) : `${fmt(item.value)} ${item.unit}`;
  const chartData = indicator ? [{ name: indicator.name, [first.name]: firstValue?.value ?? null, [second.name]: secondValue?.value ?? null }] : [];
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Compare UP health indicators</h1><p className="text-slate-500">Compare any of the {sourceIndicators.length} NFHS-5 factsheet fields between two Uttar Pradesh districts.</p></header><div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">{[[firstName,setFirstName],[secondName,setSecondName]].map(([value,setValue],index)=><select aria-label={`District ${index+1}`} className={box} value={value} onChange={(event)=>setValue(event.target.value)} key={index}>{districts.map((district)=><option key={district.code} value={district.name}>{district.name}</option>)}</select>)}<input aria-label="Filter health indicators" className={box} placeholder="Search health indicators..." value={search} onChange={(event)=>setSearch(event.target.value)}/><select aria-label="Health indicator" className={`${box} md:col-span-2 xl:col-span-3`} value={indicator?.name ?? ""} onChange={(event)=>setIndicatorName(event.target.value)}>{shownIndicators.map((item)=><option key={item.name} value={item.name}>{item.name} ({item.unit})</option>)}</select></div>{indicator&&<><div className="grid gap-4 md:grid-cols-2"><Card title={`${first.name} · ${indicator.name}`}><p className="py-5 text-4xl font-bold text-blue-700">{valueText(firstValue)}</p></Card><Card title={`${second.name} · ${indicator.name}`}><p className="py-5 text-4xl font-bold text-rose-600">{valueText(secondValue)}</p></Card></div><Card title={`${indicator.name} comparison`}><div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis domain={indicator.unit==="%"?[0,100]:["auto","auto"]}/><Tooltip/><Bar dataKey={first.name} name={first.name} fill="#2563eb"/><Bar dataKey={second.name} name={second.name} fill="#f43f5e"/></BarChart></ResponsiveContainer></div><p className="text-sm text-slate-500">Source: NFHS-5 district factsheet ({referencePeriod}). Missing and invalid values are not charted.</p></Card></>}</div>;
}

function Rankings() {
  const [metric, setMetric] = useState("health_score");
  const ranked = [...districts].sort((a,b)=>{
    const first = metric === "health_score" ? healthScore(a) : a.values[metric];
    const second = metric === "health_score" ? healthScore(b) : b.values[metric];
    if (first == null) return second == null ? 0 : 1;
    if (second == null) return -1;
    const direction = metric === "health_score" || indicators.find((item)=>item.key===metric)?.direction === "higher" ? -1 : 1;
    return (first - second) * direction;
  });
  const current = indicators.find((item)=>item.key===metric);
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">UP health rankings</h1><p className="text-slate-500">Ranks use NFHS-5 health data only ({referencePeriod}).</p></header><select aria-label="Rank by health measure" className={box} value={metric} onChange={(event)=>setMetric(event.target.value)}><option value="health_score">Relative health score</option>{indicators.map((item)=><option key={item.key} value={item.key}>{item.name}</option>)}</select><Card title={metric==="health_score"?"Relative health score":"District health indicator values"} subtitle={metric==="health_score"?"Equal-weight summary of the four core measures; not an official index":`${current?.name} (${current?.unit})`}><div className="divide-y">{ranked.map((district,index)=>{const value=metric==="health_score"?healthScore(district):district.values[metric];return <Link to="/district-analysis" state={{district:district.name}} key={district.code} className="flex items-center gap-3 py-3 hover:bg-slate-50"><b className="w-8 text-center">{value==null?"—":index+1}</b><span className="flex-1 font-medium text-blue-800">{district.name}</span><span className="w-24 text-right font-bold">{fmt(value)}{value==null?"":metric==="health_score"?"":" %"}</span></Link>})}</div></Card></div>;
}

function Indicators() {
  const allFields = districts[0]?.nfhs5Indicators ?? [];
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">UP health indicators</h1><p className="text-slate-500">Four summary measures plus all source fields from the NFHS-5 factsheet.</p></header><Card title="Core measures"><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50"><tr>{["Indicator","Unit","Better when","Source"].map((item)=><th className="p-3" key={item}>{item}</th>)}</tr></thead><tbody>{indicators.map((item)=><tr className="border-b" key={item.key}><td className="p-3 font-medium">{item.name}</td><td className="p-3">{item.unit}</td><td className="p-3">{item.direction==="higher"?"Higher":"Lower"}</td><td className="p-3 text-slate-500">{item.source}</td></tr>)}</tbody></table></div></Card><Card title={`All ${allFields.length} source health fields`}><div className="max-h-[36rem] overflow-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="sticky top-0 bg-slate-50"><tr><th className="p-3">Factsheet indicator</th><th className="p-3">Unit</th></tr></thead><tbody>{allFields.map((item,index)=><tr className="border-b" key={`${item.name}-${index}`}><td className="p-3">{item.name}</td><td className="p-3">{item.unit}</td></tr>)}</tbody></table></div></Card></div>;
}

const healthSchemes = [
  { name: "Ayushman Bharat – PM-JAY", theme: "Financial protection", audience: "Eligible low-income and vulnerable families", purpose: "Hospitalization cover for eligible families through empanelled hospitals.", districtAction: "Help eligible residents check entitlement, find empanelled hospitals, and resolve e-card or claim access issues.", link: "https://pmjay.gov.in/", source: "National Health Authority" },
  { name: "Ayushman Arogya Mandir", theme: "Primary care", audience: "People living in the service area", purpose: "Bring comprehensive primary health services closer to communities.", districtAction: "Improve facility readiness, outreach, screening, referral follow-up, and awareness of the services available locally.", link: "https://nhm.gov.in/", source: "National Health Mission" },
  { name: "Janani Suraksha Yojana (JSY)", theme: "Maternal health", audience: "Eligible pregnant women, with special focus on low-performing states including Uttar Pradesh", purpose: "Promote institutional delivery and reduce maternal and neonatal mortality through cash assistance and care linkage.", districtAction: "Strengthen ASHA support, pregnancy registration, timely referral, and follow-up after delivery.", link: "https://www.nhm.gov.in/index1.php?lang=1&level=3&lid=309&sublinkid=841", source: "National Health Mission" },
  { name: "Janani Shishu Suraksha Karyakram (JSSK)", theme: "Maternal and newborn health", audience: "Pregnant women delivering in public facilities and sick infants", purpose: "Provide free and cashless delivery and related services at government health facilities, including transport and diagnostics as specified by the programme.", districtAction: "Track awareness and availability of entitlements at facilities; review referral transport and grievance resolution.", link: "https://www.nhm.gov.in/index4.php?lang=1&level=0&lid=171&linkid=150", source: "National Health Mission" },
  { name: "Universal Immunization Programme (UIP)", theme: "Child and maternal health", audience: "Pregnant women, infants, and children", purpose: "Provide vaccination through the government health system against vaccine-preventable diseases.", districtAction: "Use due lists and outreach sessions to identify missed children, reduce missed doses, and improve completion follow-up.", link: "https://www.nhm.gov.in/index1.php?lang=1&level=2&lid=220&sublinkid=824", source: "National Health Mission" },
  { name: "Rashtriya Bal Swasthya Karyakram (RBSK)", theme: "Child health", audience: "Children from birth to 18 years", purpose: "Screen for birth defects, diseases, deficiencies, and developmental delays, with early intervention and referral support.", districtAction: "Strengthen screening coverage, district early-intervention referrals, treatment follow-up, and family awareness.", link: "https://www.nhm.gov.in/index1.php?lang=1&level=0&lid=773&linkid=499", source: "National Health Mission" },
  { name: "Pradhan Mantri Matru Vandana Yojana (PMMVY)", theme: "Maternal health and nutrition", audience: "Eligible pregnant and lactating women", purpose: "Provide maternity benefit through direct benefit transfer to support health-seeking behaviour and partial wage-loss compensation, subject to scheme eligibility and conditions.", districtAction: "Help eligible women register through the official portal or local Anganwadi/ASHA support and complete required steps on time.", link: "https://www.wcd.gov.in/offerings/pradhan-mantri-matru-vandana-yojana", source: "Ministry of Women and Child Development" },
];

function HealthSchemes() {
  const [theme, setTheme] = useState("All health areas");
  const themes = ["All health areas", ...new Set(healthSchemes.map((scheme) => scheme.theme))];
  const shown = theme === "All health areas" ? healthSchemes : healthSchemes.filter((scheme) => scheme.theme === theme);
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Government health schemes</h1><p className="text-slate-500">Programmes that districts in Uttar Pradesh can use to improve access, prevention, and health outcomes.</p></header><div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-950"><b>How to use this page:</b> Link the local health gap to the relevant programme, then coordinate implementation through district health facilities and frontline workers. Scheme eligibility and benefits can change; check the official source before applying. These are programme references, not a live report of district coverage or funding.</div><label className="flex flex-wrap items-center gap-3 text-sm font-medium">Filter by health area<select aria-label="Filter schemes by health area" className={box} value={theme} onChange={(event) => setTheme(event.target.value)}>{themes.map((item) => <option key={item}>{item}</option>)}</select></label><div className="grid gap-4 xl:grid-cols-2">{shown.map((scheme) => <Card key={scheme.name} title={scheme.name} subtitle={scheme.theme}><div className="space-y-3 text-sm leading-6"><p><b>Who it serves:</b> {scheme.audience}</p><p><b>What it does:</b> {scheme.purpose}</p><p><b>District improvement action:</b> {scheme.districtAction}</p><a className="inline-flex font-semibold text-blue-700 underline" href={scheme.link} target="_blank" rel="noreferrer">Official information — {scheme.source} ↗</a></div></Card>)}</div></div>;
}

function Sources() {
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Health data source</h1><p className="text-slate-500">Source and processing notes for the Uttar Pradesh dashboard.</p></header><Card title="NFHS-5 district factsheet">{["Published by the Ministry of Health and Family Welfare with IIPS",`Reference period: ${referencePeriod}`,"Coverage: 75 Uttar Pradesh districts","107 health factsheet fields per district","District aliases reconciled to current UP names"].map((item)=><p className="border-b py-3 text-sm" key={item}>{item}</p>)}<p className="mt-3 text-sm text-amber-800">Percentage values outside 0-100 are excluded from normalized display; original source values remain available in the source CSV.</p></Card><Card title="Downloads"><p className="text-sm">The district detail page exports all factsheet indicators for the selected district. Full UP files are available in the project data folder.</p></Card></div>;
}

function About() {
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">About this health dashboard</h1><p className="text-slate-500">District-level NFHS-5 health data for Uttar Pradesh.</p></header><Card title="Relative health score"><p className="text-sm leading-6">The score min-max normalizes the four core measures across the 75 UP districts, reverses the two lower-is-better measures, and averages all four with equal weight. It is a project summary measure, not an official government index. It is withheld if any of the four inputs is missing.</p></Card><Card title="Reference period and limits"><p className="text-sm leading-6">NFHS-5 observations refer to 2019-21 and are not current-year estimates. The factsheet contains one reference period, so the dashboard does not invent historical trends or forecasts.</p></Card></div>;
}

function MapView() {
  const ranked = [...districts].sort((a,b)=>(healthScore(b)??-1)-(healthScore(a)??-1));
  const [selectedName, setSelectedName] = useState("Jaunpur");
  const selected = districts.find((district) => district.name === selectedName) ?? districts[0];
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Uttar Pradesh health districts</h1><p className="text-slate-500">Interactive boundary map and NFHS-5 health score for all 75 Uttar Pradesh districts.</p></header><Card title="District health map" subtitle="Map colors represent the project’s relative health score; click a district to select it."><UpDistrictMap selectedDistrict={selected.name} onSelect={setSelectedName} height={500}/><div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4"><div><b className="text-lg">{selected.name}</b><p className="text-sm text-slate-500">Health score {fmt(healthScore(selected))} / 100 · {selected.nfhs5Indicators.length} source fields · {referencePeriod}</p></div><Link className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" to="/district-analysis" state={{district:selected.name}}>Open {selected.name} analysis →</Link></div></Card><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{ranked.map((district,index)=><button type="button" onClick={()=>setSelectedName(district.name)} key={district.code} className={`rounded-xl border bg-white p-4 text-left transition hover:border-blue-400 ${selected.name===district.name?"border-blue-500 ring-2 ring-blue-100":"border-slate-200"}`}><div className="mb-3 h-2 rounded-full" style={{background:`hsl(${Math.max(8,8+(healthScore(district)??0)*1.12)} 72% 52%)`}}/><b>{district.name}</b><p className="text-sm text-slate-500">Health score {fmt(healthScore(district))} / 100</p><p className="mt-2 text-xs text-slate-400">{district.nfhs5Indicators.length} source fields · {referencePeriod}</p></button>)}</div></div>;
}

function Insights() {
  const district = districts.find((item)=>item.name==="Jaunpur");
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Health insights</h1><p className="text-slate-500">Descriptive summaries of the available NFHS-5 UP health measures.</p></header><Card title="Jaunpur"><p className="text-sm">Relative health score: {fmt(healthScore(district))} / 100.</p><div className="mt-3 space-y-2">{indicators.map((item)=><p className="flex justify-between border-b py-2 text-sm" key={item.key}><span>{item.name}</span><b>{fmt(district.values[item.key])} {item.unit}</b></p>)}</div><p className="mt-4 text-xs text-slate-500">Relative score is descriptive, equal-weighted, and not an official index.</p></Card></div>;
}

function Reports() {
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Health data export</h1><p className="text-slate-500">Export the full factsheet for a selected UP district.</p></header><Card title="District CSV"><p className="text-sm text-slate-600">Open a district analysis page and choose “Download health CSV” to export its 107 NFHS-5 factsheet fields and original source cells.</p><Link className="mt-3 inline-block font-semibold text-blue-700 underline" to="/district-analysis">Open district health dashboard →</Link></Card></div>;
}

export default function Explore() {
  const path = useLocation().pathname;
  const pages = {"/compare":Compare,"/rankings":Rankings,"/indicators":Indicators,"/health-schemes":HealthSchemes,"/data-sources":Sources,"/about":About,"/map":MapView,"/ai-insights":Insights,"/reports":Reports};
  const Page = pages[path] ?? About;
  return <Page/>;
}
