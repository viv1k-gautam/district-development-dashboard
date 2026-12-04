import { Link } from "react-router-dom";
import { Activity, ArrowRight, Database, MapPinned } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Card from "../components/Card";
import { districts, indicators, healthScore, referencePeriod } from "../data/districtSample";

const fmt = (value, digits = 1) => value == null || !Number.isFinite(Number(value)) ? "No data" : Number(value).toFixed(digits);

export default function Home() {
  const ranked = [...districts].sort((a, b) => (healthScore(b) ?? -1) - (healthScore(a) ?? -1));
  const chart = indicators.map((indicator) => ({
    indicator: indicator.name,
    districts: districts.filter((district) => district.values[indicator.key] != null).length,
  }));
  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm font-semibold text-blue-700">UTTAR PRADESH · HEALTH</p><h1 className="mt-1 text-3xl font-bold text-slate-900">District Health Analytics</h1><p className="mt-1 text-slate-500">Explore NFHS-5 health indicators across all 75 Uttar Pradesh districts.</p></div>
      <Link to="/district-analysis" className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white">Open district analysis <ArrowRight className="ml-2 inline" size={16}/></Link>
    </header>
    <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"><strong>Source period:</strong> NFHS-5 (2019-21). These are historical district estimates, not current-year measurements.</div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[[MapPinned,"UP districts",districts.length,"All districts included"],[Activity,"Health measures",107,"NFHS-5 factsheet fields per district"],[Database,"Core measures",indicators.length,"Shown in the dashboard summary"],[Activity,"Reference period",referencePeriod,"NFHS-5"]].map(([Icon,title,value,note])=><Card key={title}><div className="flex items-center gap-3"><span className="rounded-xl bg-blue-50 p-3 text-blue-700"><Icon size={21}/></span><div><p className="text-sm text-slate-500">{title}</p><p className="text-2xl font-bold text-slate-900">{value}</p><p className="text-xs text-slate-500">{note}</p></div></div></Card>)}
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="District coverage" subtitle="Source values available for each core health measure"><div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{top:10,right:10,bottom:42,left:4}}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="indicator" interval={0} angle={-15} textAnchor="end" height={70}/><YAxis domain={[0,75]} allowDecimals={false}/><Tooltip/><Bar dataKey="districts" name="Districts with data" fill="#2563eb" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></Card>
      <Card title="Relative health score" subtitle="Equal-weight, peer-relative summary of the four core measures; not an official index"><div className="max-h-[34rem] divide-y divide-slate-100 overflow-y-auto">{ranked.map((district,index)=><Link to="/district-analysis" state={{district:district.name}} key={district.code} className="flex items-center justify-between py-3 hover:bg-slate-50"><span className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-sm font-bold">{index+1}</span><span><b className="block text-sm">{district.name}</b><small className="text-slate-500">{district.state}</small></span></span><b>{fmt(healthScore(district))}</b></Link>)}</div></Card>
    </div>
    <div className="grid gap-3 md:grid-cols-3">{[["Compare districts","/compare","Compare health values across UP"],["Health indicators","/indicators","Review definitions and units"],["Data sources","/data-sources","NFHS-5 source and cleaning notes"]].map(([title,to,note])=><Link key={to} to={to} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-300"><b>{title}</b><p className="mt-1 text-sm text-slate-500">{note}</p></Link>)}</div>
  </div>;
}
