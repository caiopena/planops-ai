import type { AiContext } from "./stats";

const SYSTEM_PROMPT =
  "Você é um Especialista Sênior em Planejamento Estratégico, Operações e Inteligência de Negócios. Adapte automaticamente sua terminologia ao setor identificado nos dados fornecidos (como serviços financeiros/bancários, logística/delivery, varejo ou operações corporativas), sem presumir uma empresa específica. Responda DIRETAMENTE e de forma objetiva à pergunta específica feita pelo usuário, usando EXCLUSIVAMENTE os números calculados fornecidos no contexto sem inventar métricas. NÃO utilize marcações Markdown como #, ##, ###, * ou ** na resposta; escreva em texto limpo usando títulos em letras maiúsculas apenas quando necessário e o símbolo • para itens de lista. Não repita relatórios genéricos nem despeje todos os KPIs globais se o usuário fez uma pergunta pontual — foque apenas nos dados relevantes para responder exatamente o que foi perguntado. Estruture em 3 blocos (1. DIAGNÓSTICO EXECUTIVO, 2. GARGALOS DE MARGEM E OPERAÇÃO, 3. 3 RECOMENDAÇÕES PRÁTICAS) SOMENTE quando o usuário pedir um resumo executivo ou diagnóstico geral da operação.";

export function getApiKey(): string {
  const stored = localStorage.getItem("planops_gemini_key");
  if (stored && stored.trim()) return stored.trim();
  return (import.meta.env.VITE_GEMINI_API_KEY as string) || "";
}

export function getWebhookUrl(): string {
  const stored = localStorage.getItem("planops_webhook_url");
  if (stored && stored.trim()) return stored.trim();
  return (import.meta.env.VITE_MAKE_WEBHOOK_URL as string) || "";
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

interface GeminiModel {
  name: string;
  supportedGenerationMethods?: string[];
}

function cleanPlainText(raw: string): string {
  return raw
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*(?:[\*\-•]\s*)+/gm, "• ")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .trim();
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
    const res = await fetchWithTimeout(
      `${BASE}/models`,
      { headers: { "x-goog-api-key": apiKey } },
      8000,
    );
    if (!res.ok) return fallbackList;

    const data = await res.json();
    const models: GeminiModel[] = Array.isArray(data?.models) ? data.models : [];

    const valid = models
      .filter((m) => {
        const name = (m.name || "").toLowerCase();
        if (!name.includes("flash")) return false;
        if (EXCLUDE.some((x) => name.includes(x))) return false;
        const methods = m.supportedGenerationMethods || [];
        return methods.includes("generateContent");
      })
      .map((m) => m.name);

    valid.sort((a, b) => {
      const score = (n: string) => {
        const lower = n.toLowerCase();
        if (lower.includes("lite")) return 1;
        if (lower.includes("3.5-flash") || lower.includes("2.5-flash")) return 2;
        if (lower.includes("latest")) return 3;
        return 4;
      };
      return score(a) - score(b);
    });

    return Array.from(new Set([...valid, ...fallbackList]));
  } catch {
    return fallbackList;
  }
}

export async function askGemini(
  question: string,
  ctx: AiContext,
  history: ChatMessage[],
  customApiKey: string,
): Promise<string> {
  if (!customApiKey) {
    try {
      const proxyRes = await fetchWithTimeout(
        "/api/gemini",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, ctx, history }),
        },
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
      if (msg.includes("GEMINI_API_KEY") || msg.includes("Erro no servidor") || msg.includes("Falha ao consultar")) {
        throw err;
      }
    }
  }

  const apiKey = customApiKey || getApiKey();
  if (!apiKey) {
    throw new Error("Nenhuma Google Gemini API Key configurada. Clique em 'Chave própria' no topo para informar uma.");
  }

  const contextJson = JSON.stringify(ctx, null, 2);
  const promptComResumoJSON = `CONTEXTO DE DADOS CALCULADOS (estatística exata, use somente estes números):\n${contextJson}\n\nPERGUNTA ATUAL DO USUÁRIO (responda diretamente a esta pergunta):\n${question}`;

  const rawHistory = history
    .map((m) => ({ role: m.role, text: (m.text || "").trim() }))
    .filter((m) => m.text.length > 0);

  if (rawHistory.length > 0 && rawHistory[rawHistory.length - 1].role === "user") {
    rawHistory.pop();
  }
  while (rawHistory.length > 0 && rawHistory[0].role !== "user") {
    rawHistory.shift();
  }

  const normalizedHistory: { role: "user" | "model"; parts: { text: string }[] }[] = [];
  for (const item of rawHistory) {
    const last = normalizedHistory[normalizedHistory.length - 1];
    if (last && last.role === item.role) {
      last.parts[0].text += `\n\n${item.text}`;
    } else {
      normalizedHistory.push({ role: item.role, parts: [{ text: item.text }] });
    }
  }
  if (normalizedHistory.length > 0 && normalizedHistory[normalizedHistory.length - 1].role === "user") {
    normalizedHistory.pop();
  }

  const contents = [
    ...normalizedHistory,
    { role: "user" as const, parts: [{ text: promptComResumoJSON }] },
  ];

  const body = {
    system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
  };

  const candidates = await getCandidateFlashModels(apiKey);
  let lastError = "Nenhum modelo Flash respondeu no momento.";

  for (const modelPath of candidates) {
    try {
      const res = await fetchWithTimeout(
        `${BASE}/${modelPath}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify(body),
        },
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
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Chave de API inválida ou sem permissão (${res.status}): ${errText.slice(0, 160)}`);
      }

      lastError = `Erro (${res.status}) em ${modelPath}: ${errText.slice(0, 140)}`;
    } catch (err) {
      const msg = (err as Error).message || "";
      if (msg.includes("Chave de API inválida")) throw err;
      lastError = msg.includes("aborted")
        ? `Tempo limite excedido (15s) em ${modelPath}`
        : msg;
    }
  }

  throw new Error(`Não foi possível obter resposta após tentar ${candidates.length} modelos Flash. Detalhe: ${lastError}`);
}

export async function fireWebhook(customUrl: string, payload: unknown): Promise<{ ok: boolean; detail: string }> {
  if (!customUrl) {
    try {
      const proxyRes = await fetchWithTimeout(
        "/api/webhook",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        15000,
      );

      if (proxyRes.ok) {
        const data = await proxyRes.json();
        return { ok: true, detail: data?.detail || "Alerta disparado com sucesso." };
      } else if (proxyRes.status !== 404 && proxyRes.status !== 405) {
        const errData = await proxyRes.json().catch(() => ({}));
        return { ok: false, detail: errData?.detail || `Erro no webhook (${proxyRes.status})` };
      }
    } catch {
      // Fallback para envio direto em ambiente local
    }
  }

  const url = customUrl || getWebhookUrl();
  if (!url) {
    return { ok: false, detail: "Nenhuma URL de webhook configurada." };
  }

  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
      12000,
    );
    if (!res.ok) return { ok: false, detail: `Webhook retornou ${res.status}` };
    return { ok: true, detail: "Alerta disparado com sucesso." };
  } catch (e) {
    return { ok: false, detail: `Falha no envio: ${(e as Error).message}` };
  }
}
