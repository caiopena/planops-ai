import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell, Legend,
} from "recharts";
import type { BairroStat } from "@/lib/stats";

const RED = "#EA1D2C";
const GREEN = "#16a34a";
const BLUE = "#2563eb";

const fmtMoney = (n: number) => `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface Props {
  bairros: BairroStat[];
}

export default function Charts({ bairros }: Props) {
  const barData = bairros.map((b) => ({
    bairro: b.bairro,
    Margem: Number(b.margemTotal.toFixed(2)),
    Frete: Number(b.freteMedio.toFixed(2)),
    negativa: b.margemTotal < 0,
  }));

  const tempoData = [...bairros]
    .sort((a, b) => b.tempoMedio - a.tempoMedio)
    .map((b) => ({ bairro: b.bairro, Tempo: Number(b.tempoMedio.toFixed(1)), acima: b.tempoMedio > 35 }));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-[#1E1E1E] mb-1">Margem de Contribuição Total vs. Custo Médio de Frete (R$)</h3>
        <p className="text-xs text-gray-400 mb-3">Bairros com margem negativa destacados em vermelho</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="bairro" angle={-35} textAnchor="end" interval={0} height={70} tick={{ fontSize: 10, fill: "#6b7280" }} />
            <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} tickFormatter={(v) => `R$${v}`} />
            <Tooltip formatter={(v) => fmtMoney(Number(v))} contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Margem" name="Margem Contribuição (R$)" radius={[4, 4, 0, 0]}>
              {barData.map((d, i) => (
                <Cell key={i} fill={d.negativa ? RED : GREEN} />
              ))}
            </Bar>
            <Bar dataKey="Frete" name="Frete Médio (R$)" fill={BLUE} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-[#1E1E1E] mb-1">Tempo Médio de Entrega por Bairro (min)</h3>
        <p className="text-xs text-gray-400 mb-3">Linha vermelha = meta SLA 35 min</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={tempoData} layout="vertical" margin={{ top: 5, right: 20, left: 0, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis type="number" tick={{ fontSize: 10, fill: "#6b7280" }} />
            <YAxis type="category" dataKey="bairro" width={120} tick={{ fontSize: 10, fill: "#6b7280" }} />
            <Tooltip formatter={(v) => `${v} min`} contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12 }} />
            <ReferenceLine x={35} stroke={RED} strokeWidth={1.5} strokeDasharray="5 3" label={{ value: "SLA 35min", position: "right", fill: RED, fontSize: 10 }} />
            <Bar dataKey="Tempo" name="Tempo Médio (min)" radius={[0, 4, 4, 0]}>
              {tempoData.map((d, i) => (
                <Cell key={i} fill={d.acima ? RED : "#2563eb"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
