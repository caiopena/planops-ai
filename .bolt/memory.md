# Project memory

## Product intent & audience

- **PlanOps AI**: strategic planning and operational intelligence web app.
- Core features: CSV upload/analysis, dynamic KPI calculation, interactive Recharts graphs, conversational Gemini AI analyst.
- Audience: analysts and operators needing quick strategic insights from data.

## Brand personality & voice

- Professional, data-driven, intelligent.
- Production-grade polish — explicitly "beautiful, not cookie cutter."

## Visual design & UX direction

- Stack: Vite + React (JSX), Tailwind CSS, Lucide React icons, Recharts for graphs.
- No extra UI theme/icon packages unless explicitly requested.
- Import convention: `@/` path alias maps to `src/`.
- "Agente Analista" panel header displays model label (currently "Gemini 3.0 Flash").

## Decisions, constraints & rationale

- **Gemini API integration (v1beta `generateContent`):**
  - Current model: `gemini-3.0-flash` (upgraded from `gemini-2.5-flash` to fix HTTP 404).
  - Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.0-flash:generateContent`
  - `system_instruction` must be an object: `{ parts: [{ text: SYSTEM_PROMPT }] }` — not a raw string (causes HTTP 400).
  - `contents` must be an array: `[{ role: "user", parts: [{ text: prompt }] }]`.
  - Auth via `x-goog-api-key` header.
  - User prompt includes a JSON summary of uploaded data context (`promptComResumoJSON`).
- **Webhook (Make / n8n) integration:**
  - Webhook URL is persisted in `localStorage` so it survives page reloads.
  - Saved automatically as the user types.
- TypeScript checking and build must pass cleanly.

## Open questions & assumptions

- API key is assumed available at runtime (env-based); storage mechanism not yet confirmed.
- CSV parsing and KPI calculation logic details not yet surfaced.
- Recharts graph types and KPI selection criteria still to be defined.
- Webhook (Make/n8n) purpose and payload contract not yet detailed.