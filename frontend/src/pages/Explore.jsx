import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Card from "../components/Card";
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

function Sources() {
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Health data source</h1><p className="text-slate-500">Source and processing notes for the Uttar Pradesh dashboard.</p></header><Card title="NFHS-5 district factsheet">{["Published by the Ministry of Health and Family Welfare with IIPS",`Reference period: ${referencePeriod}`,"Coverage: 75 Uttar Pradesh districts","107 health factsheet fields per district","District aliases reconciled to current UP names"].map((item)=><p className="border-b py-3 text-sm" key={item}>{item}</p>)}<p className="mt-3 text-sm text-amber-800">Percentage values outside 0-100 are excluded from normalized display; original source values remain available in the source CSV.</p></Card><Card title="Downloads"><p className="text-sm">The district detail page exports all factsheet indicators for the selected district. Full UP files are available in the project data folder.</p></Card></div>;
}

function About() {
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">About this health dashboard</h1><p className="text-slate-500">District-level NFHS-5 health data for Uttar Pradesh.</p></header><Card title="Relative health score"><p className="text-sm leading-6">The score min-max normalizes the four core measures across the 75 UP districts, reverses the two lower-is-better measures, and averages all four with equal weight. It is a project summary measure, not an official government index. It is withheld if any of the four inputs is missing.</p></Card><Card title="Reference period and limits"><p className="text-sm leading-6">NFHS-5 observations refer to 2019-21 and are not current-year estimates. The factsheet contains one reference period, so the dashboard does not invent historical trends or forecasts.</p></Card></div>;
}

function MapView() {
  const ranked = [...districts].sort((a,b)=>(healthScore(b)??-1)-(healthScore(a)??-1));
  return <div className="space-y-4"><header><h1 className="text-3xl font-bold">Uttar Pradesh health districts</h1><p className="text-slate-500">All 75 districts with their NFHS-5 health score and source-data availability.</p></header><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{ranked.map((district,index)=><Link to="/district-analysis" state={{district:district.name}} key={district.code} className="rounded-xl border border-slate-200 bg-white p-4"><div className="mb-3 h-2 rounded-full" style={{background:`hsl(${215-index*4} 75% 50%)`}}/><b>{district.name}</b><p className="text-sm text-slate-500">{district.state} · health score {fmt(healthScore(district))}</p><p className="mt-2 text-xs text-slate-400">{district.nfhs5Indicators.length} source fields · {referencePeriod}</p></Link>)}</div></div>;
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
  const pages = {"/compare":Compare,"/rankings":Rankings,"/indicators":Indicators,"/data-sources":Sources,"/about":About,"/map":MapView,"/ai-insights":Insights,"/reports":Reports};
  const Page = pages[path] ?? About;
  return <Page/>;
}
