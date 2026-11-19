import { useState } from "react";
import { Zap, X, Loader2, Mail, ShieldCheck } from "lucide-react";
import type { AiContext } from "@/lib/stats";
import { fireWebhook, getRecipientEmail } from "@/lib/gemini";

interface Props {
  ctx: AiContext;
  lastQuestion: string | null;
  lastDiagnosis: string | null;
}

function formatDiagnosisHtml(raw: string | null): string {
  if (!raw) return "<p>Nenhum diagnóstico gerado no chat antes do disparo.</p>";

  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const clean = line.replace(/^#{1,6}\s*/, "").replace(/\*\*/g, "");
      if (/^[1-3]\)/.test(clean)) {
        return `<h4 style="margin: 14px 0 6px; color: #1E1E1E;">${clean}</h4>`;
      }
      if (clean.startsWith("•") || clean.startsWith("-") || clean.startsWith("*")) {
        const item = clean.replace(/^[•\-\*]\s*/, "");
        const colonIdx = item.indexOf(":");
        if (colonIdx > 0 && colonIdx < 45) {
          return `<p style="margin: 4px 0 4px 12px;">• <b>${item.slice(0, colonIdx + 1)}</b>${item.slice(colonIdx + 1)}</p>`;
        }
        return `<p style="margin: 4px 0 4px 12px;">• ${item}</p>`;
      }
      return `<p style="margin: 6px 0;">${clean}</p>`;
    })
    .join("");
}

export default function WebhookCard({ ctx, lastQuestion, lastDiagnosis }: Props) {
  const [urlInput, setUrlInput] = useState(localStorage.getItem("planops_webhook_url") || "");
  const [showCustomUrl, setShowCustomUrl] = useState(false);
  const [emailInput, setEmailInput] = useState(getRecipientEmail());
  const [status, setStatus] = useState<{ ok: boolean; detail: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [payload, setPayload] = useState("");

  const buildPayload = (recipientEmail: string) => {
    const bairrosCriticos = ctx.bairrosCriticos.map((b) => ({
      bairro: b.bairro,
      regiao: b.regiao,
      margem_total_rs: b.margemTotal,
      frete_medio_rs: b.freteMedio,
      taxa_atraso_pct: b.taxaAtraso,
      tempo_medio_min: b.tempoMedio,
      total_pedidos: b.totalPedidos,
    }));

    const listaHtml = bairrosCriticos.length
      ? bairrosCriticos
          .map(
            (b) =>
              `<li><b>${b.bairro} (${b.regiao})</b>: Margem R$ ${b.margem_total_rs.toFixed(2)} | Custo médio R$ ${b.frete_medio_rs.toFixed(2)} | Atraso ${b.taxa_atraso_pct.toFixed(1)}% (${b.tempo_medio_min.toFixed(0)} min)</li>`,
          )
          .join("")
      : "<li>Nenhuma anomalia crítica detectada na base atual.</li>";

    const perguntaHtml = lastQuestion
      ? `<p style="background: #F3F4F6; padding: 10px 12px; border-left: 3px solid #EA1D2C; margin: 8px 0 12px; color: #1E1E1E;"><b>Pergunta enviada ao Agente:</b> ${lastQuestion}</p>`
      : "";

    const diagHtml = formatDiagnosisHtml(lastDiagnosis);

    return {
      origem: "PlanOps AI",
      timestamp: new Date().toISOString(),
      email_destino: recipientEmail,
      bairros_criticos: bairrosCriticos,
      resumo_geral: {
        volume_pedidos: ctx.kpis.volumePedidos,
        gmv_rs: ctx.kpis.receitaBruta,
        margem_total_rs: ctx.kpis.margemTotal,
        taxa_atraso_pct: ctx.kpis.taxaAtraso,
        tempo_medio_min: ctx.kpis.tempoMedio,
      },
      ultima_pergunta_ia: lastQuestion || "Nenhuma pergunta registrada.",
      ultimo_diagnostico_ia: lastDiagnosis || "Sem diagnóstico disponível ainda.",
      resumo_email_html: `
        <h3>🚨 Alerta Operacional — PlanOps AI</h3>
        <p><b>Resumo Geral:</b> ${ctx.kpis.volumePedidos} operações | Volume R$ ${ctx.kpis.receitaBruta.toFixed(2)} | Margem Total R$ ${ctx.kpis.margemTotal.toFixed(2)} | Atraso ${ctx.kpis.taxaAtraso.toFixed(1)}%</p>
        <h4>Unidades Críticas Identificadas:</h4>
        <ul>${listaHtml}</ul>
        <h4>Diagnóstico do Agente IA:</h4>
        ${perguntaHtml}
        ${diagHtml}
      `.trim(),
    };
  };

  const handleFire = async () => {
    setStatus(null);
    const email = emailInput.trim();

    if (!email || !email.includes("@")) {
      setStatus({ ok: false, detail: "Digite um e-mail válido para receber o relatório." });
      return;
    }

    const pl = buildPayload(email);
    setPayload(JSON.stringify(pl, null, 2));

    setLoading(true);
    const res = await fireWebhook(urlInput.trim(), pl);
    setLoading(false);
    setStatus(
      res.ok
        ? { ok: true, detail: `Relatório enviado com sucesso para ${email}! Verifique a caixa de entrada.` }
        : res,
    );
    if (!res.ok) setShowModal(true);
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#EA1D2C]" />
          <h3 className="text-sm font-semibold text-[#1E1E1E]">Automação de Alertas por E-mail (Make + Gmail)</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-[11px] bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded-full font-medium">
            <ShieldCheck className="w-3 h-3" />
            Webhook conectado
          </span>
          <button
            onClick={() => setShowCustomUrl((s) => !s)}
            className="text-[11px] text-gray-400 hover:text-gray-600 underline"
          >
            {showCustomUrl ? "Ocultar URL" : "Webhook próprio"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <div className={`${showCustomUrl ? "md:col-span-4" : "md:col-span-8"} relative`}>
          <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="email"
            value={emailInput}
            onChange={(e) => {
              const v = e.target.value;
              setEmailInput(v);
              localStorage.setItem("planops_recipient_email", v);
            }}
            placeholder="Digite seu e-mail para receber o alerta e a análise da IA"
            className="w-full text-sm border border-gray-200 rounded-lg pl-9 pr-3 py-2 outline-none focus:border-[#EA1D2C] text-[#1E1E1E]"
          />
        </div>

        {showCustomUrl && (
          <input
            value={urlInput}
            onChange={(e) => {
              const v = e.target.value;
              setUrlInput(v);
              localStorage.setItem("planops_webhook_url", v);
            }}
            placeholder="URL customizada do Webhook (Make / n8n)"
            className="md:col-span-4 text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-[#EA1D2C] text-[#1E1E1E]"
          />
        )}

        <button
          onClick={handleFire}
          disabled={loading}
          className="md:col-span-4 flex items-center justify-center gap-2 text-sm bg-[#EA1D2C] text-white px-4 py-2 rounded-lg hover:bg-[#c81724] transition-colors disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
          Disparar Alerta por E-mail
        </button>
      </div>

      {status && (
        <p className={`text-xs mt-2 ${status.ok ? "text-green-600" : "text-red-600"}`}>{status.detail}</p>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h4 className="font-semibold text-[#1E1E1E]">Payload JSON do Alerta de Anomalias</h4>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <pre className="overflow-auto p-4 text-xs text-[#1E1E1E] bg-gray-50 flex-1 whitespace-pre-wrap">{payload}</pre>
            <div className="p-3 border-t border-gray-200 flex justify-end">
              <button onClick={() => navigator.clipboard?.writeText(payload)} className="text-sm bg-gray-900 text-white px-3 py-1.5 rounded-lg">Copiar JSON</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
