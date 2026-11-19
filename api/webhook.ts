export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, detail: "Método não permitido." });
  }

  const webhookUrl = (process.env.MAKE_WEBHOOK_URL || "").trim();
  if (!webhookUrl) {
    return res.status(500).json({
      ok: false,
      detail: "MAKE_WEBHOOK_URL não configurada nas variáveis de ambiente da Vercel.",
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const makeRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body || {}),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!makeRes.ok) {
      return res.status(502).json({ ok: false, detail: `Make retornou status ${makeRes.status}.` });
    }

    return res.status(200).json({ ok: true, detail: "Alerta disparado com sucesso." });
  } catch (err: any) {
    return res.status(500).json({ ok: false, detail: `Falha no envio: ${err?.message || "erro"}` });
  }
}
