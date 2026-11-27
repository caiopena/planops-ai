import { Layers, BarChart3, TrendingUp, TrendingDown, Activity, AlertTriangle } from "lucide-react";
import type { Kpis } from "@/lib/stats";

export default function KpiCards({ kpis }: { kpis: Kpis }) {
  const icons = [Layers, BarChart3, TrendingUp, Activity, AlertTriangle];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
      {kpis.dynamicCards.map((c, idx) => {
        const Icon = c.isNegative ? TrendingDown : icons[idx % icons.length];
        const color = c.isNegative || c.isAlert ? "#EA1D2C" : "#1E1E1E";

        return (
          <div
            key={c.key}
            className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col gap-1.5 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs text-gray-500 font-medium truncate" title={c.label}>
                {c.label}
              </span>
              <Icon className="w-4 h-4 shrink-0" style={{ color }} />
            </div>
            <span className="text-lg font-bold truncate" style={{ color }} title={c.formatted}>
              {c.formatted}
            </span>
            {c.sub && (
              <span className="text-xs font-medium truncate" style={{ color: c.isNegative || c.isAlert ? "#EA1D2C" : "#6b7280" }}>
                {c.sub}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}