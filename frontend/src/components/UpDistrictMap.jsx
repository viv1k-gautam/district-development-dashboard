import { useMemo } from "react";
import boundariesJson from "../data/upDistricts.geojson?raw";
import { districts, healthScore } from "../data/districtSample";

const WIDTH = 760;
const HEIGHT = 570;
const PAD = 18;
const boundaries = JSON.parse(boundariesJson);

function getPolygons(geometry) {
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function projectFactory() {
  const points = boundaries.features.flatMap((feature) => getPolygons(feature.geometry).flatMap((polygon) => polygon[0]));
  const longitudes = points.map(([longitude]) => longitude);
  const latitudes = points.map(([, latitude]) => latitude);
  const minX = Math.min(...longitudes), maxX = Math.max(...longitudes);
  const minY = Math.min(...latitudes), maxY = Math.max(...latitudes);
  const scale = Math.min((WIDTH - PAD * 2) / (maxX - minX), (HEIGHT - PAD * 2) / (maxY - minY));
  const mapWidth = (maxX - minX) * scale, mapHeight = (maxY - minY) * scale;
  const offsetX = (WIDTH - mapWidth) / 2, offsetY = (HEIGHT - mapHeight) / 2;
  return ([longitude, latitude]) => [offsetX + (longitude - minX) * scale, offsetY + (maxY - latitude) * scale];
}

function colorForScore(score) {
  if (score == null) return "#e2e8f0";
  const hue = 8 + Math.max(0, Math.min(100, score)) * 1.12;
  return `hsl(${hue} 72% 52%)`;
}

export default function UpDistrictMap({ selectedDistrict, onSelect, height = 430 }) {
  const project = useMemo(projectFactory, []);
  const scores = useMemo(() => new Map(districts.map((district) => [district.name.toLowerCase(), healthScore(district)])), []);
  const paths = boundaries.features.map((feature) => {
    const name = feature.properties.district;
    const score = scores.get(name.toLowerCase());
    const d = getPolygons(feature.geometry).map((polygon) => polygon.map((ring) => ring.map((point, index) => {
      const [x, y] = project(point);
      return `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
    }).join(" ") + " Z").join(" ")).join(" ");
    return { name, score, d };
  });

  return <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-sky-50 via-white to-blue-50 p-2">
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Interactive health map of Uttar Pradesh districts" className="mx-auto block w-full" style={{ height, maxHeight: "70vh" }}>
      <g stroke="#ffffff" strokeWidth="1.35" strokeLinejoin="round">
        {paths.map(({ name, score, d }) => <path key={name} d={d} fill={name.toLowerCase() === selectedDistrict?.toLowerCase() ? "#155eef" : colorForScore(score)} className="cursor-pointer transition-colors hover:fill-blue-700" tabIndex={0} role="button" aria-label={`${name}, health score ${score == null ? "no data" : score.toFixed(1)}`} onClick={() => onSelect?.(name)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onSelect?.(name); }}><title>{name} · health score {score == null ? "No data" : score.toFixed(1)}</title></path>)}
      </g>
    </svg>
    <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1 text-xs text-slate-600"><span>Click a district to open its health analysis</span><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#f04438]"/>Lower score <i className="ml-2 h-2.5 w-2.5 rounded-sm bg-[#24a148]"/>Higher score <i className="ml-2 h-2.5 w-2.5 rounded-sm bg-[#155eef]"/>Selected</span></div>
  </div>;
}
