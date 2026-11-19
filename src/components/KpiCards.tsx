import { Package, DollarSign, TrendingUp, TrendingDown, Truck, Clock } from "lucide-react";
import type { Kpis } from "@/lib/stats";

const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function KpiCards({ kpis }: { kpis: Kpis }) {
  const margemPos = kpis.margemTotal >= 0;
  const cards = [
    { label: "Volume de Pedidos", value: kpis.volumePedidos.toLocaleString("pt-BR"), icon: Package, color: "#1E1E1E", sub: "" },
    { label: "Receita Bruta (GMV R$)", value: `R$ ${fmt(kpis.receitaBruta)}`, icon: DollarSign, color: "#1E1E1E", sub: "" },
    { label: "Margem de Contribuição Total", value: `R$ ${fmt(kpis.margemTotal)}`, icon: margemPos ? TrendingUp : TrendingDown, color: margemPos ? "#16a34a" : "#EA1D2C", sub: margemPos ? "Positiva" : "Negativa" },
    { label: "Custo Médio de Frete", value: `R$ ${fmt(kpis.custoFreteMedio)}`, icon: Truck, color: "#1E1E1E", sub: "" },
    { label: "Taxa de Atraso / Tempo Médio", value: `${fmt(kpis.taxaAtraso)}%`, icon: Clock, color: kpis.taxaAtraso > 20 ? "#EA1D2C" : "#1E1E1E", sub: `${fmt(kpis.tempoMedio)} min médio` },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div key={c.label} className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col gap-1.5 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500 font-medium">{c.label}</span>
              <Icon className="w-4 h-4" style={{ color: c.color }} />
            </div>
            <span className="text-lg font-bold" style={{ color: c.color }}>{c.value}</span>
            {c.sub && <span className="text-xs font-medium" style={{ color: c.color }}>{c.sub}</span>}
          </div>
        );
      })}
    </div>
  );
}
