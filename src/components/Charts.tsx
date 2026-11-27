import { useEffect, useMemo, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend,
} from "recharts";
import type { DataRow } from "@/data/sampleData";
import {
  computeCategoryBreakdown,
  detectMetricUnit,
  formatMetricValue,
  humanizeColumn,
  isAverageMetric,
  type DatasetSchema,
} from "@/lib/stats";

const RED = "#EA1D2C";
const GREEN = "#16a34a";
const BLUE = "#2563eb";

interface Props {
  rows: DataRow[];
  schema: DatasetSchema;
}

function compactAxis(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)}k`;
  return String(v);
}

export default function Charts({ rows, schema }: Props) {
  const [groupCol, setGroupCol] = useState<string>(schema.categoryCols[0] ?? "");

  useEffect(() => {
    setGroupCol(schema.categoryCols[0] ?? "");
  }, [schema]);

  const sumCols = useMemo(() => schema.numericCols.filter((c) => !isAverageMetric(c)), [schema]);
  const avgCols = useMemo(() => schema.numericCols.filter((c) => isAverageMetric(c)), [schema]);

  const primarySumCol = sumCols[0] ?? schema.numericCols[0] ?? "";
  const secondarySumCol = sumCols[1] ?? "";
  const primaryAvgCol = avgCols[0] ?? schema.numericCols[1] ?? primarySumCol;

  const breakdown = useMemo(
    () => (groupCol ? computeCategoryBreakdown(rows, groupCol).slice(0, 12) : []),
    [rows, groupCol],
  );

  if (!groupCol || !primarySumCol) return null;

  const primaryUnit = detectMetricUnit(primarySumCol);
  const secondaryUnit = secondarySumCol ? detectMetricUnit(secondarySumCol) : "number";
  const avgUnit = detectMetricUnit(primaryAvgCol);

  const barData = breakdown.map((b) => ({
    category: b.category,
    Metric1: b.sums[primarySumCol] ?? 0,
    Metric2: secondarySumCol ? b.sums[secondarySumCol] ?? 0 : 0,
    negative: (b.sums[primarySumCol] ?? 0) < 0,
  }));

  const avgData = [...breakdown]
    .sort((a, b) => (b.avgs[primaryAvgCol] ?? 0) - (a.avgs[primaryAvgCol] ?? 0))
    .map((b) => ({
      category: b.category,
      AvgMetric: b.avgs[primaryAvgCol] ?? 0,
      hasAlert: b.alertRate > 20,
      alertRate: b.alertRate,
      alertCount: b.alertCount,
      totalCount: b.count,
    }));

  return (
    <div className="space-y-3">
      {schema.categoryCols.length > 1 && (
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs text-gray-500">Agrupar gráficos por:</span>
          <select
            value={groupCol}
            onChange={(e) => setGroupCol(e.target.value)}
            className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white text-[#1E1E1E] outline-none focus:border-[#EA1D2C]"
          >
            {schema.categoryCols.slice(0, 4).map((col) => (
              <option key={col} value={col}>
                {humanizeColumn(col)}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-[#1E1E1E] mb-1">
            {humanizeColumn(primarySumCol)}
            {secondarySumCol ? ` vs. ${humanizeColumn(secondarySumCol)}` : ""} por {humanizeColumn(groupCol)}
          </h3>
          <p className="text-xs text-gray-400 mb-3">Comparativo consolidado (eixos independentes por escala)</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="category"
                angle={-35}
                textAnchor="end"
                interval={0}
                height={70}
                tick={{ fontSize: 10, fill: "#6b7280" }}
              />
              <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "#6b7280" }} tickFormatter={compactAxis} />
              {secondarySumCol && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 10, fill: BLUE }}
                  tickFormatter={compactAxis}
                />
              )}
              <Tooltip
                formatter={(v, name) =>
                  formatMetricValue(
                    Number(v),
                    name === humanizeColumn(primarySumCol) ? primaryUnit : secondaryUnit,
                  )
                }
                contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                yAxisId="left"
                dataKey="Metric1"
                name={humanizeColumn(primarySumCol)}
                fill={GREEN}
                radius={[4, 4, 0, 0]}
              >
                {barData.map((d, i) => (
                  <Cell key={i} fill={d.negative ? RED : GREEN} />
                ))}
              </Bar>
              {secondarySumCol && (
                <Bar
                  yAxisId="right"
                  dataKey="Metric2"
                  name={humanizeColumn(secondarySumCol)}
                  fill={BLUE}
                  radius={[4, 4, 0, 0]}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-[#1E1E1E] mb-1">
            Média de {humanizeColumn(primaryAvgCol)} por {humanizeColumn(groupCol)}
          </h3>
          <p className="text-xs text-gray-400 mb-3">Categorias com taxa de alertas acima de 20% destacadas em vermelho</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={avgData} layout="vertical" margin={{ top: 5, right: 20, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 10, fill: "#6b7280" }} tickFormatter={compactAxis} />
              <YAxis type="category" dataKey="category" width={125} tick={{ fontSize: 10, fill: "#6b7280" }} />
              <Tooltip
                formatter={(v, _name, item) => {
                  const payload = item?.payload as { alertRate?: number; alertCount?: number; totalCount?: number } | undefined;
                  const base = formatMetricValue(Number(v), avgUnit);
                  if (!payload) return base;
                  return `${base} · Alertas: ${payload.alertRate?.toFixed(1)}% (${payload.alertCount}/${payload.totalCount})`;
                }}
                contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12 }}
              />
              <Bar dataKey="AvgMetric" name={humanizeColumn(primaryAvgCol)} radius={[0, 4, 4, 0]}>
                {avgData.map((d, i) => (
                  <Cell key={i} fill={d.hasAlert ? RED : BLUE} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}