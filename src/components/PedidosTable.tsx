import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Pedido } from "@/data/sampleData";

interface Props {
  pedidos: Pedido[];
}

const fmt = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function PedidosTable({ pedidos }: Props) {
  const [regiao, setRegiao] = useState("Todas");
  const [bairro, setBairro] = useState("Todos");
  const [status, setStatus] = useState("Todos");
  const [q, setQ] = useState("");

  const regioes = useMemo(() => ["Todas", ...Array.from(new Set(pedidos.map((p) => p.Regiao)))], [pedidos]);
  const bairros = useMemo(() => ["Todos", ...Array.from(new Set(pedidos.map((p) => p.Bairro)))], [pedidos]);
  const statuses = useMemo(() => ["Todos", ...Array.from(new Set(pedidos.map((p) => p.Status)))], [pedidos]);

  const filtered = useMemo(() => {
    return pedidos.filter((p) => {
      if (regiao !== "Todas" && p.Regiao !== regiao) return false;
      if (bairro !== "Todos" && p.Bairro !== bairro) return false;
      if (status !== "Todos" && p.Status !== status) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        if (!(`${p.ID_Pedido} ${p.Bairro} ${p.Categoria} ${p.Motivo_Atraso}`.toLowerCase().includes(s))) return false;
      }
      return true;
    });
  }, [pedidos, regiao, bairro, status, q]);

  const selectCls = "text-sm border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white text-[#1E1E1E] outline-none focus:border-[#EA1D2C]";

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="p-4 flex items-center gap-2 flex-wrap border-b border-gray-100">
        <h3 className="text-sm font-semibold text-[#1E1E1E] mr-auto">Tabela de Pedidos ({filtered.length})</h3>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" className={`pl-8 ${selectCls}`} />
        </div>
        <select value={regiao} onChange={(e) => setRegiao(e.target.value)} className={selectCls}>{regioes.map((r) => <option key={r}>{r}</option>)}</select>
        <select value={bairro} onChange={(e) => setBairro(e.target.value)} className={selectCls}>{bairros.map((r) => <option key={r}>{r}</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>{statuses.map((r) => <option key={r}>{r}</option>)}</select>
      </div>
      <div className="overflow-auto max-h-[420px]">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 sticky top-0">
            <tr className="text-left text-gray-500">
              <th className="px-3 py-2 font-medium">ID</th>
              <th className="px-3 py-2 font-medium">Data</th>
              <th className="px-3 py-2 font-medium">Região</th>
              <th className="px-3 py-2 font-medium">Bairro</th>
              <th className="px-3 py-2 font-medium text-right">Pedido</th>
              <th className="px-3 py-2 font-medium text-right">Frete</th>
              <th className="px-3 py-2 font-medium text-right">Margem</th>
              <th className="px-3 py-2 font-medium text-right">Tempo</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Motivo Atraso</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const atrasado = String(p.Status).toLowerCase() === "atrasado";
              const margemNeg = p.Margem_Contribuicao_RS < 0;
              return (
                <tr key={p.ID_Pedido} className="border-t border-gray-100 hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium text-[#1E1E1E]">{p.ID_Pedido}</td>
                  <td className="px-3 py-2 text-gray-600">{p.Data}</td>
                  <td className="px-3 py-2 text-gray-600">{p.Regiao}</td>
                  <td className="px-3 py-2 text-gray-700">{p.Bairro}</td>
                  <td className="px-3 py-2 text-right text-gray-700">R$ {fmt(p.Valor_Pedido_RS)}</td>
                  <td className="px-3 py-2 text-right text-gray-700">R$ {fmt(p.Custo_Frete_RS)}</td>
                  <td className={`px-3 py-2 text-right font-semibold ${margemNeg ? "text-[#EA1D2C]" : "text-green-600"}`}>R$ {fmt(p.Margem_Contribuicao_RS)}</td>
                  <td className={`px-3 py-2 text-right ${p.Tempo_Entrega_Min > 35 ? "text-[#EA1D2C] font-semibold" : "text-gray-700"}`}>{p.Tempo_Entrega_Min}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium ${atrasado ? "bg-red-100 text-[#EA1D2C]" : "bg-green-100 text-green-700"}`}>
                      {p.Status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-500">{p.Motivo_Atraso || "—"}</td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={10} className="px-3 py-8 text-center text-gray-400">Nenhum pedido encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
