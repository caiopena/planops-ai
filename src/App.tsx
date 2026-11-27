import { useMemo, useState } from "react";
import { Database } from "lucide-react";
import Header from "@/components/Header";
import KpiCards from "@/components/KpiCards";
import Charts from "@/components/Charts";
import WebhookCard from "@/components/WebhookCard";
import PedidosTable from "@/components/PedidosTable";
import ChatAgent from "@/components/ChatAgent";
import { sampleDataSports, type DataRow } from "@/data/sampleData";
import { computeKpis, buildAiContext, detectSchema } from "@/lib/stats";

export default function App() {
  const [rows, setRows] = useState<DataRow[]>([]);
  const [source, setSource] = useState<string>("");

  const schema = useMemo(() => detectSchema(rows), [rows]);
  const kpis = useMemo(() => computeKpis(rows), [rows]);
  const aiContext = useMemo(() => (rows.length ? buildAiContext(rows) : null), [rows]);
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);
  const [lastDiagnosis, setLastDiagnosis] = useState<string | null>(null);

  const handleDiagnosis = (answer: string, question?: string) => {
    setLastDiagnosis(answer);
    if (question) setLastQuestion(question);
  };

  const loadSample = () => {
    setRows(sampleDataSports);
    setSource("transmissoes_esportivas.csv (50 transmissões)");
    setLastQuestion(null);
    setLastDiagnosis(null);
  };

  const loadCsv = (data: DataRow[], name: string) => {
    setRows(data);
    setSource(name);
    setLastQuestion(null);
    setLastDiagnosis(null);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <Header onLoadSample={loadSample} onLoadCsv={loadCsv} />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <main className="lg:w-[65%] p-4 space-y-4 overflow-auto">
          {rows.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-gray-500 mt-8 space-y-4">
              <p className="text-sm">
                Nenhuma base carregada. Clique em <strong>Carregar Base Exemplo (50)</strong> ou faça <strong>Upload CSV</strong> para começar.
              </p>
              <button
                onClick={loadSample}
                className="inline-flex items-center gap-2 text-sm bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors shadow-sm"
              >
                <Database className="w-4 h-4" />
                Carregar Base Exemplo (50 transmissões)
              </button>
            </div>
          ) : (
            <>
              <div className="text-xs text-gray-500">
                Base ativa: <span className="font-medium text-[#1E1E1E]">{source}</span> — {rows.length}{" "}
                {schema.entityPlural.toLowerCase()}
              </div>
              <KpiCards kpis={kpis} />
              <Charts rows={rows} schema={schema} />
              <WebhookCard ctx={aiContext!} lastQuestion={lastQuestion} lastDiagnosis={lastDiagnosis} />
              <PedidosTable rows={rows} schema={schema} />
            </>
          )}
        </main>

        <aside className="lg:w-[35%] h-[55vh] lg:h-auto lg:sticky lg:top-[65px] shrink-0">
          <ChatAgent ctx={aiContext} onDiagnosis={handleDiagnosis} />
        </aside>
      </div>
    </div>
  );
}