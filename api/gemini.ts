const SYSTEM_PROMPT =
  "Você é um Especialista Sênior em Planejamento Estratégico, Operações e Inteligência de Negócios. Adapte automaticamente sua terminologia ao setor identificado nos dados fornecidos (como serviços financeiros/bancários, logística/delivery, varejo ou operações corporativas), sem presumir uma empresa específica. Responda DIRETAMENTE e de forma objetiva à pergunta específica feita pelo usuário, usando EXCLUSIVAMENTE os números calculados fornecidos no contexto sem inventar métricas. NÃO utilize marcações Markdown como #, ##, ###, * ou ** na resposta; escreva em texto limpo usando títulos em letras maiúsculas apenas quando necessário e o símbolo • para itens de lista. Não repita relatórios genéricos nem despeje todos os KPIs globais se o usuário fez uma pergunta pontual — foque apenas nos dados relevantes para responder exatamente o que foi perguntado. Estruture em 3 blocos (1. DIAGNÓSTICO EXECUTIVO, 2. GARGALOS DE MARGEM E OPERAÇÃO, 3. 3 RECOMENDAÇÕES PRÁTICAS) SOMENTE quando o usuário pedir um resumo executivo ou diagnóstico geral da operação.";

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
    const models: { name?: string; supportedGenerationMethods?: string[] }[] = Array.isArray(data?.models)
      ? data.models
      : [];

    const valid = models
      .filter((m) => {
        const name = (m.name || "").toLowerCase();
        if (!name.includes("flash")) return false;
        if (EXCLUDE.some((x) => name.includes(x))) return false;
        const methods = m.supportedGenerationMethods || [];
        return methods.includes("generateContent");
      })
      .map((m) => m.name as string);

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

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido." });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY não configurada nas variáveis de ambiente do servidor.",
    });
  }

  try {
    const { question, ctx, history = [] } = req.body || {};
    if (!question || !ctx) {
      return res.status(400).json({ error: "Pergunta ou contexto ausente." });
    }

    const contextJson = JSON.stringify(ctx, null, 2);
    const promptComResumoJSON = `CONTEXTO DE DADOS CALCULADOS (estatística exata, use somente estes números):\n${contextJson}\n\nPERGUNTA ATUAL DO USUÁRIO (responda diretamente a esta pergunta):\n${question}`;

    const rawHistory = (Array.isArray(history) ? history : [])
      .map((m: any) => ({ role: m.role, text: String(m.text || "").trim() }))
      .filter((m: any) => m.text.length > 0);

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
        const apiRes = await fetchWithTimeout(
          `${BASE}/${modelPath}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify(body),
          },
          15000,
        );

        if (apiRes.ok) {
          const data = await apiRes.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return res.status(200).json({ text: cleanPlainText(String(text)) });
          }
          lastError = `Resposta vazia de ${modelPath}`;
          continue;
        }

        const errText = await apiRes.text();
        lastError = `Erro (${apiRes.status}) em ${modelPath}: ${errText.slice(0, 140)}`;
      } catch (err: any) {
        lastError = err?.message || "Falha de conexão com o Gemini.";
      }
    }

    return res.status(502).json({ error: `Falha ao consultar modelos Flash: ${lastError}` });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Erro interno no servidor." });
  }
}
