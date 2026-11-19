import { useMemo, useState } from "react";
import Header from "@/components/Header";
import KpiCards from "@/components/KpiCards";
import Charts from "@/components/Charts";
import WebhookCard from "@/components/WebhookCard";
import PedidosTable from "@/components/PedidosTable";
import ChatAgent from "@/components/ChatAgent";
import { sampleDataRJ, type Pedido } from "@/data/sampleData";
import { computeKpis, computeBairroStats, buildAiContext } from "@/lib/stats";

export default function App() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [source, setSource] = useState<string>("");

  const kpis = useMemo(() => computeKpis(pedidos), [pedidos]);
  const bairroStats = useMemo(() => computeBairroStats(pedidos), [pedidos]);
  const aiContext = useMemo(() => (pedidos.length ? buildAiContext(pedidos) : null), [pedidos]);
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);
  const [lastDiagnosis, setLastDiagnosis] = useState<string | null>(null);

  const handleDiagnosis = (answer: string, question?: string) => {
    setLastDiagnosis(answer);
    if (question) setLastQuestion(question);
  };

  const loadSample = () => {
    setPedidos(sampleDataRJ);
    setSource("Base Exemplo RJ (50 pedidos)");
    setLastQuestion(null);
    setLastDiagnosis(null);
  };

  const loadCsv = (p: Pedido[], name: string) => {
    setPedidos(p);
    setSource(name);
    setLastQuestion(null);
    setLastDiagnosis(null);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <Header onLoadSample={loadSample} onLoadCsv={loadCsv} />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left panel — 65% */}
        <main className="lg:w-[65%] p-4 space-y-4 overflow-auto">
          {pedidos.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-gray-500 mt-8">
              <p className="text-sm">
                Nenhuma base carregada. Clique em <strong>Carregar Base Exemplo RJ</strong> ou faça <strong>Upload CSV</strong> para começar.
              </p>
            </div>
          ) : (
            <>
              <div className="text-xs text-gray-500">
                Base ativa: <span className="font-medium text-[#1E1E1E]">{source}</span> — {pedidos.length} pedidos
              </div>
              <KpiCards kpis={kpis} />
              <Charts bairros={bairroStats} />
              <WebhookCard ctx={aiContext!} lastQuestion={lastQuestion} lastDiagnosis={lastDiagnosis} />
              <PedidosTable pedidos={pedidos} />
            </>
          )}
        </main>

        {/* Right panel — 35% fixed */}
        <aside className="lg:w-[35%] h-[55vh] lg:h-auto lg:sticky lg:top-[65px] shrink-0">
          <ChatAgent ctx={aiContext} onDiagnosis={handleDiagnosis} />
        </aside>
      </div>
    </div>
  );
}