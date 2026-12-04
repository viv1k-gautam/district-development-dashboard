import {
  Home, Map as MapIcon, BarChart3, GitCompare, Activity, HeartHandshake,
  Trophy, Sparkles, FileText, Database, Info,
} from "lucide-react";

export const navItems = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/map", label: "UP Districts", icon: MapIcon },
  { to: "/district-analysis", label: "District Health", icon: BarChart3 },
  { to: "/compare", label: "Compare Health", icon: GitCompare },
  { to: "/indicators", label: "Health Indicators", icon: Activity },
  { to: "/health-schemes", label: "Health Schemes", icon: HeartHandshake },
  { to: "/rankings", label: "Health Rankings", icon: Trophy },
  { to: "/ai-insights", label: "Health Insights", icon: Sparkles },
  { to: "/reports", label: "Health Exports", icon: FileText },
  { to: "/data-sources", label: "NFHS-5 Source", icon: Database },
  { to: "/about", label: "About", icon: Info },
];
