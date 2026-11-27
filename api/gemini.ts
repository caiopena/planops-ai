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
