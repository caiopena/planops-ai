import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { DataRow } from "@/data/sampleData";
import {
  detectMetricUnit,
  formatMetricValue,
  humanizeColumn,
  isAlertRow,
  type DatasetSchema,
} from "@/lib/stats";

interface Props {
  rows: DataRow[];
  schema: DatasetSchema;
}

export default function PedidosTable({ rows, schema }: Props) {
  const [filter1, setFilter1] = useState("Todos");
  const [filter2, setFilter2] = useState("Todos");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [q, setQ] = useState("");

  useEffect(() => {
    setFilter1("Todos");
    setFilter2("Todos");
    setStatusFilter("Todos");
    setQ("");
  }, [rows]);

  const catCol1 = schema.categoryCols[0] ?? "";
  const catCol2 = schema.categoryCols[1] ?? "";
  const statusCol = schema.statusCol;

  const opts1 = useMemo(
    () => (catCol1 ? ["Todos", ...Array.from(new Set(rows.map((r) => String(r[catCol1] ?? ""))))] : []),
    [rows, catCol1],
  );
  const opts2 = useMemo(
    () => (catCol2 ? ["Todos", ...Array.from(new Set(rows.map((r) => String(r[catCol2] ?? ""))))] : []),
    [rows, catCol2],
  );
  const statusOpts = useMemo(
    () => (statusCol ? ["Todos", ...Array.from(new Set(rows.map((r) => String(r[statusCol] ?? ""))))] : []),
    [rows, statusCol],
  );

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (catCol1 && filter1 !== "Todos" && String(r[catCol1]) !== filter1) return false;
      if (catCol2 && filter2 !== "Todos" && String(r[catCol2]) !== filter2) return false;
      if (statusCol && statusFilter !== "Todos" && String(r[statusCol]) !== statusFilter) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        const blob = Object.values(r).join(" ").toLowerCase();
        if (!blob.includes(s)) return false;
      }
      return true;
    });
  }, [rows, catCol1, catCol2, statusCol, filter1, filter2, statusFilter, q]);

  const visibleCols = schema.columns;
  const selectCls =
    "text-sm border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white text-[#1E1E1E] outline-none focus:border-[#EA1D2C]";

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="p-4 flex items-center gap-2 flex-wrap border-b border-gray-100">
        <h3 className="text-sm font-semibold text-[#1E1E1E] mr-auto">
          Tabela de {schema.entityPlural} ({filtered.length})
        </h3>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" className={`pl-8 ${selectCls}`} />
        </div>
        {catCol1 && (
          <select value={filter1} onChange={(e) => setFilter1(e.target.value)} className={selectCls}>
            {opts1.map((o) => (
              <option key={o} value={o}>
                {o === "Todos" ? `${humanizeColumn(catCol1)}: Todos` : o}
              </option>
            ))}
          </select>
        )}
        {catCol2 && (
          <select value={filter2} onChange={(e) => setFilter2(e.target.value)} className={selectCls}>
            {opts2.map((o) => (
              <option key={o} value={o}>
                {o === "Todos" ? `${humanizeColumn(catCol2)}: Todos` : o}
              </option>
            ))}
          </select>
        )}
        {statusCol && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectCls}>
            {statusOpts.map((o) => (
              <option key={o} value={o}>
                {o === "Todos" ? "Status: Todos" : o}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="overflow-x-auto overflow-y-auto max-h-[420px]">
        <table className="w-full min-w-max text-xs">
          <thead className="bg-gray-50 sticky top-0 z-10">
            <tr className="text-left text-gray-500">
              {visibleCols.map((col) => {
                const isNum = schema.numericCols.includes(col);
                return (
                  <th key={col} className={`px-3 py-2 font-medium whitespace-nowrap ${isNum ? "text-right" : ""}`}>
                    {humanizeColumn(col)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row, idx) => {
              const rowAlert = isAlertRow(row, schema.statusCol, schema.reasonCol);
              return (
                <tr key={String(row[schema.idCol] ?? idx)} className="border-t border-gray-100 hover:bg-gray-50">
                  {visibleCols.map((col, colIdx) => {
                    const val = row[col];
                    const isNum = typeof val === "number";

                    if (col === statusCol) {
                      return (
                        <td key={col} className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium ${
                              rowAlert ? "bg-red-100 text-[#EA1D2C]" : "bg-green-100 text-green-700"
                            }`}
                          >
                            {String(val)}
                          </span>
                        </td>
                      );
                    }

                    if (isNum) {
                      const unit = detectMetricUnit(col);
                      const neg = val < 0;
                      return (
                        <td
                          key={col}
                          className={`px-3 py-2 text-right whitespace-nowrap ${
                            neg ? "text-[#EA1D2C] font-semibold" : "text-gray-700"
                          }`}
                        >
                          {formatMetricValue(val, unit)}
                        </td>
                      );
                    }

                    return (
                      <td
                        key={col}
                        className={`px-3 py-2 whitespace-nowrap ${
                          colIdx === 0 ? "font-medium text-[#1E1E1E]" : "text-gray-600"
                        }`}
                      >
                        {String(val ?? "—")}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={visibleCols.length || 1} className="px-3 py-8 text-center text-gray-400">
                  Nenhum registro encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}