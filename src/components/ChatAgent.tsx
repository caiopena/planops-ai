import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Sparkles, Loader2, MessageSquare, AlertCircle } from "lucide-react";
import type { AiContext } from "@/lib/stats";
import { askGemini, getApiKey, type ChatMessage } from "@/lib/gemini";

function buildDynamicQuestions(ctx: AiContext | null): string[] {
  if (!ctx) {
    return [
      "Quais unidades tiveram o pior custo-benefício operacional e onde houve anomalia de SLA?",
      "Onde estamos perdendo margem de contribuição e como corrigir?",
      "Gere um resumo executivo semanal para Planejamento Estratégico.",
    ];
  }

  const serialized = JSON.stringify(ctx).toLowerCase();
  const topCritical = ctx.bairrosCriticos?.[0];

  const isBanking =
    serialized.includes("consignado") ||
    serialized.includes("crédito") ||
    serialized.includes("câmbio") ||
    serialized.includes("kyc") ||
    serialized.includes("corporate") ||
    serialized.includes("private") ||
    serialized.includes("microcrédito") ||
    serialized.includes("recebíveis");

  const isDelivery =
    serialized.includes("entregador") ||
    serialized.includes("pizza") ||
    serialized.includes("lanches") ||
    serialized.includes("japonesa") ||
    serialized.includes("copacabana") ||
    serialized.includes("barra da tijuca");

  if (isBanking) {
    return [
      topCritical
        ? `Por que ${topCritical.bairro} (${topCritical.regiao}) está com margem negativa e estouro de SLA?`
        : "Quais agências e produtos financeiros tiveram o pior custo operacional e atraso de SLA?",
      "Onde estamos perdendo margem líquida e como reduzir gargalos de esteira, KYC e antifraude?",
      "Gere um resumo executivo semanal das operações financeiras para Planejamento Estratégico.",
    ];
  }

  if (isDelivery) {
    return [
      topCritical
        ? `Por que ${topCritical.bairro} (${topCritical.regiao}) lidera o prejuízo logístico e como corrigir?`
        : "Quais bairros tiveram o pior custo-benefício de frete e onde houve anomalia de atraso?",
      "Onde estamos perdendo margem de contribuição na operação e como otimizar as rotas?",
      "Gere um resumo executivo semanal da operação para Planejamento Estratégico.",
    ];
  }

  return [
    topCritical
      ? `Quais fatores explicam a margem negativa em ${topCritical.bairro} (${topCritical.regiao}) e como corrigir?`
      : "Quais unidades tiveram o pior custo-benefício operacional e onde houve anomalia de SLA?",
    "Onde estamos perdendo margem de contribuição e quais gargalos impactam mais o SLA?",
    "Gere um resumo executivo semanal da operação para Planejamento Estratégico.",
  ];
}

interface Props {
  ctx: AiContext | null;
  onDiagnosis: (text: string, question?: string) => void;
}

export default function ChatAgent({ ctx, onDiagnosis }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const quickQuestions = useMemo(() => buildDynamicQuestions(ctx), [ctx]);

  useEffect(() => {
    setMessages([]);
    setError(null);
  }, [ctx]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const send = async (question: string) => {
    if (!question.trim() || loading || !ctx) return;
    setError(null);
    const cleanQuestion = question.trim();
    const userMsg: ChatMessage = { role: "user", text: cleanQuestion };
    const newHist = [...messages, userMsg];
    setMessages(newHist);
    setInput("");
    setLoading(true);
    try {
      const answer = await askGemini(cleanQuestion, ctx, messages, getApiKey());
      setMessages([...newHist, { role: "model", text: answer }]);
      onDiagnosis(answer, cleanQuestion);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white border-l border-gray-200">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-[#EA1D2C] flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-[#1E1E1E]">Agente Analista</h2>
          <p className="text-[11px] text-gray-500">Talk to your CSV — Gemini Flash</p>
        </div>
      </div>

      <div className="px-3 py-2.5 border-b border-gray-100 flex flex-col gap-1.5">
        <span className="text-[11px] text-gray-400 font-medium">Perguntas rápidas</span>
        {quickQuestions.map((q) => (
          <button
            key={q}
            onClick={() => send(q)}
            disabled={loading || !ctx}
            className="text-left text-xs bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg px-2.5 py-1.5 text-[#1E1E1E] disabled:opacity-50 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-auto px-3 py-3 space-y-3">
        {messages.length === 0 && !loading && (
          <div className="text-center text-gray-400 mt-10 px-4">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">Carregue uma base e faça uma pergunta sobre seus dados operacionais.</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs whitespace-pre-wrap leading-relaxed ${
                m.role === "user" ? "bg-[#EA1D2C] text-white rounded-br-sm" : "bg-gray-100 text-[#1E1E1E] rounded-bl-sm"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-3 py-2">
              <Loader2 className="w-4 h-4 text-gray-500 animate-spin" />
            </div>
          </div>
        )}
        {error && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-gray-200">
        <div className="flex gap-2 items-end">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder="Pergunte sobre seus dados…"
            className="flex-1 text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-[#EA1D2C] resize-none max-h-24 text-[#1E1E1E]"
          />
          <button
            onClick={() => send(input)}
            disabled={loading || !ctx || !input.trim()}
            className="bg-[#EA1D2C] text-white rounded-xl p-2.5 hover:bg-[#c81724] disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}