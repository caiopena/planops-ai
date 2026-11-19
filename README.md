# PlanOps AI — Planejamento Estratégico & Inteligência Operacional

Plataforma interativa de Business Intelligence e Inteligência Artificial (**Talk to your CSV**) desenvolvida para transformar dados operacionais brutos em diagnósticos financeiros, monitoramento de SLA e automação de alertas executivos por e-mail.

## Principais Funcionalidades

- **Ingestão Multi-Setor (CSV):** Carregamento instantâneo da base oficial (`planejamento_ops_rj.csv`) ou upload de qualquer planilha CSV estruturada (logística/delivery, serviços financeiros/bancários, e-commerce/fulfillment).
- **Motor Matemático Determinístico:** Cálculo exato no front-end de GMV/Volume, Margem de Contribuição Total, Custo Operacional Médio, Taxa de Atraso e SLA por unidade, eliminando alucinações numéricas da IA.
- **Agente Analista Contextual (Google Gemini):** Chat interativo que adapta sua terminologia e suas perguntas sugeridas ao setor da planilha carregada, com fila dinâmica de fallback entre modelos Flash.
- **Automação de Alertas (Make.com + Gmail):** Disparo em 1 clique de relatórios executivos em HTML contendo métricas críticas, a pergunta feita ao agente e o plano de ação gerado pela IA para qualquer e-mail informado.
- **Segurança via Serverless Proxy:** Integração com Gemini API e Webhooks protegida por Vercel Serverless Functions (`/api/gemini` e `/api/webhook`), mantendo credenciais ocultas do cliente.

## Stack Tecnológica

- **Front-end:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Processamento de Dados:** PapaParse
- **Inteligência Artificial:** Google Gemini REST API (Flash models)
- **Back-end / Deploy:** Vercel Serverless Functions & Vercel Web Analytics
- **Automação:** Make.com (Custom Webhook + Gmail)

## Bases de Dados de Teste

- `public/planejamento_ops_rj.csv` — 50 operações de delivery no Rio de Janeiro (gargalos na Zona Oeste vs. alta eficiência na Zona Sul).
- `operacoes_bancarias_50.csv` — 50 operações financeiras (Corporate, Private, Consignado, Câmbio e gargalos de KYC/antifraude).
- `ecommerce_fulfillment_50.csv` — 50 pedidos de varejo omnichannel (Dark Stores urbanas vs. Centros de Distribuição).

## Como Executar Localmente

```bash
npm install
npm run dev
```
