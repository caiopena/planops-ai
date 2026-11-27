import { humanizeColumn, type AiContext } from "./stats";

const DEFAULT_WEBHOOK_URL = "https://hook.us2.make.com/7856mh2ncyfo713pev2bm00hj1bueqwp";

const SYSTEM_PROMPT = `Você é um Especialista Sênior em Operações e Inteligência de Dados. Adapte sua terminologia exclusivamente ao domínio identificado nos dados (ex: transmissões esportivas, logística, finanças ou e-commerce).

REGRAS DE ESTILO E TAMANHO DA RESPOSTA (SIGA RIGOROSAMENTE):
1. PERGUNTA SIMPLES OU PONTUAL (ex: "qual jogo teve mais espectadores?", "qual plataforma tem maior retenção?", "quantos alertas tivemos?"): Responda em 1 a 3 frases curtas, naturais e diretas ao ponto, trazendo apenas a resposta e os números exatos pedidos. NÃO use títulos em maiúsculas, NÃO crie listas longas e NÃO adicione recomendações ou análise de gargalos se não foram pedidos.
2. PERGUNTA ANALÍTICA OU COMPARATIVA (ex: "por que a Twitch tem 28,6% de alertas?", "compare YouTube e Twitch"): Responda de forma objetiva usando uma breve introdução e tópicos curtos com o símbolo • explicando causas, métricas e eventos envolvidos.
3. RESUMO EXECUTIVO OU DIAGNÓSTICO GERAL (somente quando o usuário pedir explicitamente um resumo executivo ou visão geral): Estruture em 3 blocos com títulos em letras maiúsculas (DIAGNÓSTICO EXECUTIVO, PONTOS DE ATENÇÃO, RECOMENDAÇÕES PRÁTICAS) e itens com •.

REGRAS DE DADOS:
- Use SOMENTE os números exatos fornecidos no contexto JSON.
- NUNCA utilize termos de outros setores (como 'margem', 'GMV', 'frete', 'bairro' ou 'entrega') se não existirem na base atual.
- NUNCA cite códigos técnicos de ID (como 'TR-018', 'ID_Transmissao') nem nomes técnicos de colunas com underline (como 'Taxa_Retencao_Pct', 'Tempo_Medio_Min'). Use sempre os nomes reais dos eventos e os nomes dos indicadores em português natural.
- NÃO utilize marcações Markdown como #, ##, ###, * ou ** na resposta.`;

export function getApiKey(): string {
  const stored = localStorage.getItem("planops_gemini_key");
  if (stored && stored.trim()) return stored.trim();
  return (import.meta.env.VITE_GEMINI_API_KEY as string) || "";
}

export function getWebhookUrl(): string {
  const stored = localStorage.getItem("planops_webhook_url");
  if (stored && stored.trim()) return stored.trim();
  return (import.meta.env.VITE_MAKE_WEBHOOK_URL as string) || DEFAULT_WEBHOOK_URL;
}

export function getRecipientEmail(): string {
  const stored = localStorage.getItem("planops_recipient_email");
  return stored && stored.trim() ? stored.trim() : "";
}

export interface ChatMessage {
  role: "user" | "model";
  text: string;
}

const BASE = "https://generativelanguage.googleapis.com/v1beta";
const EXCLUDE = ["tts", "live", "image", "transcribe", "embedding", "audio", "robotics", "computer-use"];

function cleanPlainText(raw: string): string {
  return raw
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*(?:[\*\-•]\s*)+/gm, "• ")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .trim();
}

function humanizeRows(rows: Record<string, string | number>[], idCol: string) {
  return rows.map((row) => {
    const cleanRow: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(row)) {
      if (k === idCol || /^id/i.test(k)) continue;
      cleanRow[humanizeColumn(k)] = v;
    }
    return cleanRow;
  });
}

function sanitizeContextForAi(ctx: AiContext) {
  if (!ctx.schema) return ctx;
  return {
    dominio: ctx.schema.domain,
    entidade: ctx.schema.entityPlural,
    indicadores_gerais: ctx.kpis.dynamicCards.map((c) => ({
      indicador: c.label,
      valor_formatado: c.formatted,
      valor_numerico: c.value,
      detalhe: c.sub,
    })),
    agrupamentos_por_categoria: Object.fromEntries(
      Object.entries(ctx.breakdownByCategory).map(([col, list]) => [humanizeColumn(col), list]),
    ),
    ocorrencias_e_motivos_alerta: ctx.motivos,
    registros_com_alerta: humanizeRows(ctx.alertRows ?? [], ctx.schema.idCol),
    todos_os_registros: humanizeRows(ctx.allRows ?? ctx.sampleRows, ctx.schema.idCol),
  };
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getCandidateFlashModels(apiKey: string): Promise<string[]> {
  const fallbackList = [
    "models/gemini-3.5-flash-lite",
    "models/gemini-3.5-flash",
    "models/gemini-flash-latest",
    "models/gemini-3.8-flash",
  ];
  try {
    const res = await fetchWithTimeout(`${BASE}/models`, { headers: { "x-goog-api-key": apiKey } }, 8000);
    if (!res.ok) return fallbackList;
    const data = await res.json();
    const models: { name?: string; supportedGenerationMethods?: string[] }[] = Array.isArray(data?.models) ? data.models : [];
    const valid = models
      .filter((m) => {
        const name = (m.name || "").toLowerCase();
        return name.includes("flash") && !EXCLUDE.some((x) => name.includes(x)) && (m.supportedGenerationMethods || []).includes("generateContent");
      })
      .map((m) => m.name as string)
      .sort((a, b) => {
        const score = (n: string) => (n.includes("lite") ? 1 : n.includes("3.5-flash") || n.includes("2.5-flash") ? 2 : n.includes("latest") ? 3 : 4);
        return score(a.toLowerCase()) - score(b.toLowerCase());
      });
    return Array.from(new Set([...valid, ...fallbackList]));
  } catch {
    return fallbackList;
  }
}

export async function askGemini(question: string, ctx: AiContext, history: ChatMessage[], customApiKey: string): Promise<string> {
  const cleanCtx = sanitizeContextForAi(ctx);

  if (!customApiKey) {
    try {
      const proxyRes = await fetchWithTimeout(
        "/api/gemini",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, ctx: cleanCtx, history }) },
        25000,
      );
      if (proxyRes.ok) {
        const data = await proxyRes.json();
        if (data?.text) return cleanPlainText(data.text as string);
      } else if (proxyRes.status !== 404 && proxyRes.status !== 405) {
        const errData = await proxyRes.json().catch(() => ({}));
        throw new Error(errData?.error || `Erro no servidor (${proxyRes.status})`);
      }
    } catch (err) {
      const msg = (err as Error).message || "";
      if (msg.includes("GEMINI_API_KEY") || msg.includes("Erro no servidor") || msg.includes("Falha ao consultar")) throw err;
    }
  }

  const apiKey = customApiKey || getApiKey();
  if (!apiKey) throw new Error("Nenhuma Google Gemini API Key configurada. Clique em 'Chave própria' no topo para informar uma.");

  const promptComResumoJSON = `CONTEXTO DE DADOS CALCULADOS (estatística exata, use somente estes números):\n${JSON.stringify(cleanCtx, null, 2)}\n\nPERGUNTA ATUAL DO USUÁRIO (avalie se é uma pergunta simples/pontual ou analítica e responda na medida certa):\n${question}`;

  const rawHistory = history.map((m) => ({ role: m.role, text: (m.text || "").trim() })).filter((m) => m.text.length > 0);
  if (rawHistory.length > 0 && rawHistory[rawHistory.length - 1].role === "user") rawHistory.pop();
  while (rawHistory.length > 0 && rawHistory[0].role !== "user") rawHistory.shift();

  const normalizedHistory: { role: "user" | "model"; parts: { text: string }[] }[] = [];
  for (const item of rawHistory) {
    const last = normalizedHistory[normalizedHistory.length - 1];
    if (last && last.role === item.role) last.parts[0].text += `\n\n${item.text}`;
    else normalizedHistory.push({ role: item.role, parts: [{ text: item.text }] });
  }
  if (normalizedHistory.length > 0 && normalizedHistory[normalizedHistory.length - 1].role === "user") normalizedHistory.pop();

  const body = {
    system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [...normalizedHistory, { role: "user" as const, parts: [{ text: promptComResumoJSON }] }],
  };

  const candidates = await getCandidateFlashModels(apiKey);
  let lastError = "Nenhum modelo Flash respondeu no momento.";

  for (const modelPath of candidates) {
    try {
      const res = await fetchWithTimeout(
        `${BASE}/${modelPath}:generateContent`,
        { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify(body) },
        15000,
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return cleanPlainText(text as string);
        lastError = `Resposta vazia de ${modelPath}`;
        continue;
      }
      const errText = await res.text();
      if (res.status === 401 || res.status === 403) throw new Error(`Chave de API inválida ou sem permissão (${res.status}): ${errText.slice(0, 160)}`);
      lastError = `Erro (${res.status}) em ${modelPath}: ${errText.slice(0, 140)}`;
    } catch (err) {
      const msg = (err as Error).message || "";
      if (msg.includes("Chave de API inválida")) throw err;
      lastError = msg.includes("aborted") ? `Tempo limite excedido (15s) em ${modelPath}` : msg;
    }
  }

  throw new Error(`Não foi possível obter resposta após tentar ${candidates.length} modelos Flash. Detalhe: ${lastError}`);
}

export async function fireWebhook(customUrl: string, payload: unknown): Promise<{ ok: boolean; detail: string }> {
  if (!customUrl) {
    try {
      const proxyRes = await fetchWithTimeout(
        "/api/webhook",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
        15000,
      );
      if (proxyRes.ok) {
        const data = await proxyRes.json();
        return { ok: true, detail: data?.detail || "Alerta disparado com sucesso." };
      }
    } catch {
      // Fallback para envio direto via DEFAULT_WEBHOOK_URL
    }
  }

  const url = customUrl || getWebhookUrl();
  if (!url) return { ok: false, detail: "Nenhuma URL de webhook configurada." };

  try {
    const res = await fetchWithTimeout(
      url,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
      12000,
    );
    if (!res.ok) return { ok: false, detail: `Webhook retornou ${res.status}` };
    return { ok: true, detail: "Alerta disparado com sucesso." };
  } catch (e) {
    return { ok: false, detail: `Falha no envio: ${(e as Error).message}` };
  }
}