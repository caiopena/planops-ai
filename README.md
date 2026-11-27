# PlanOps AI — Inteligência Operacional & Talk to your CSV

Dashboard analítico agnóstico a domínio que transforma planilhas CSV em indicadores executivos, gráficos comparativos dinâmicos, diagnósticos via Inteligência Artificial (Google Gemini) e disparos automatizados de alertas por e-mail.

O sistema conta com uma base padrão embutida de **Transmissões Esportivas (50 registros)** e detecta automaticamente a estrutura de qualquer outro CSV enviado via upload, reconfigurando KPIs, eixos de gráficos, filtros da tabela e perguntas sugeridas do chat sem exigir colunas fixas.

---

## Principais Funcionalidades

* **Detecção Automática de Schema:** Lê qualquer CSV (delimitado por `,` ou `;`), classifica colunas numéricas (diferenciando totais acumulados de médias e percentuais), identifica dimensões categóricas e reconhece linhas com status de alerta ou ocorrência.
* **Gráficos Dinâmicos com Eixos Independentes:** Agrupa métricas por qualquer categoria da planilha (como Plataforma, Competição ou Formato) e utiliza eixos Y independentes para comparar grandezas de escalas diferentes sem achatamento visual, destacando categorias com alta taxa de alertas.
* **Agente Analista com Resposta Adaptativa (Gemini Flash):**
  * Gera sugestões de perguntas rápidas de acordo com o tema e os pontos críticos da planilha carregada.
  * Adapta a profundidade da resposta ao tipo de pergunta: respostas diretas e curtas para consultas pontuais, tópicos analíticos para comparações e diagnósticos estruturados quando solicitado um resumo executivo.
* **Automação de Alertas por E-mail (Make + Gmail):** Dispara via webhook um relatório HTML formatado contendo os indicadores consolidados, os pontos de atenção da base e o último diagnóstico gerado pelo agente de IA.
* **Arquitetura Serverless:** Utiliza rotas `/api/gemini` e `/api/webhook` na Vercel para proteger chaves de API em produção, com suporte opcional a chave própria e webhook customizado diretamente pela interface.

---

## Bases de Dados para Teste

1. **Base Padrão Embutida (`Carregar Base Exemplo`):**
   * **Transmissões Esportivas (50 registros):** Métricas de audiência e operação ao vivo (`Visualizações Totais`, `Pico Simultâneo`, `Mensagens no Chat`, `Tempo Médio`, `Taxa de Retenção (%)`, `Status` e `Ocorrência` técnica) distribuídas entre diferentes competições, formatos e plataformas.
2. **Arquivos CSV Adicionais na Raiz do Repositório (para testar via `Upload CSV`):**
   * `ecommerce_fulfillment_50.csv` — Operações de e-commerce, pedidos, prazos e fulfillment.
   * `operacoes_bancarias_50.csv` — Esteira de crédito, SLA, KYC e indicadores financeiros.
   * `planejamento_ops_rj.csv` — Operações logísticas, custos de frete, margem de contribuição e tempos de entrega.

---

## Stack Tecnológica

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
* **Dados & Visualização:** PapaParse, Recharts
* **IA & Integrações:** Google Gemini API (com fallback automático entre modelos Flash), Make (Webhooks) e Vercel Serverless Functions

---

## Como Executar Localmente

1. Clone o repositório e instale as dependências:
   ```bash
   git clone [https://github.com/seu-usuario/planops-ai.git](https://github.com/seu-usuario/planops-ai.git)
   cd planops-ai
   npm install