import type { DataRow } from "@/data/sampleData";

export type MetricUnit = "currency" | "percent" | "minutes" | "number";

export interface DynamicKpiItem {
  key: string;
  label: string;
  value: number;
  formatted: string;
  sub: string;
  unit: MetricUnit;
  isNegative?: boolean;
  isAlert?: boolean;
}

export interface CategoryBreakdownItem {
  category: string;
  secondary: string;
  count: number;
  alertCount: number;
  alertRate: number;
  sums: Record<string, number>;
  avgs: Record<string, number>;
}

export interface DatasetSchema {
  columns: string[];
  numericCols: string[];
  categoryCols: string[];
  idCol: string;
  dateCol: string;
  statusCol: string;
  reasonCol: string;
  entityPlural: string;
  domain: "sports" | "delivery" | "banking" | "ecommerce" | "generic";
}

export interface Kpis {
  volumePedidos: number;
  receitaBruta: number;
  margemTotal: number;
  custoFreteMedio: number;
  taxaAtraso: number;
  tempoMedio: number;
  dynamicCards: DynamicKpiItem[];
  entityPlural: string;
  alertCount: number;
}

export interface BairroStat {
  bairro: string;
  regiao: string;
  totalPedidos: number;
  gmv: number;
  freteMedio: number;
  freteTotal: number;
  margemTotal: number;
  margemMedia: number;
  taxaAtraso: number;
  tempoMedio: number;
}

export interface RegiaoStat {
  regiao: string;
  totalPedidos: number;
  gmv: number;
  freteMedio: number;
  margemTotal: number;
  margemMedia: number;
  taxaAtraso: number;
  tempoMedio: number;
}

export interface MotivoStat {
  motivo: string;
  totalPedidos: number;
  taxaAtraso: number;
  tempoMedio: number;
}

export interface AiContext {
  kpis: Kpis;
  regioes: RegiaoStat[];
  bairros: BairroStat[];
  motivos: MotivoStat[];
  bairrosCriticos: BairroStat[];
  schema: DatasetSchema;
  breakdownByCategory: Record<string, CategoryBreakdownItem[]>;
  sampleRows: DataRow[];
  alertRows: DataRow[];
  allRows: DataRow[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function parseSmartNumber(val: unknown): number | null {
  if (typeof val === "number") return isNaN(val) ? null : val;
  if (typeof val !== "string") return null;
  const s = val.trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{2}\/\d{2}\/\d{4}/.test(s)) return null;
  if (/[a-zA-Z]/.test(s.replace(/^R\$\s*/i, ""))) return null;

  let cleaned = s.replace(/^R\$\s*/i, "").replace(/%$/, "").trim();
  if (cleaned.includes(".") && cleaned.includes(",")) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(",")) {
    cleaned = cleaned.replace(",", ".");
  }
  const n = Number(cleaned);
  return isNaN(n) ? null : n;
}

export function normalizeRow(raw: Record<string, unknown>): DataRow {
  const out: DataRow = {};
  for (const [k, v] of Object.entries(raw)) {
    const cleanKey = k.trim();
    if (!cleanKey) continue;
    const parsed = parseSmartNumber(v);
    out[cleanKey] = parsed !== null && !/^id/i.test(cleanKey) ? parsed : String(v ?? "").trim();
  }
  return out;
}

export const normalizePedido = normalizeRow;

export function detectMetricUnit(col: string): MetricUnit {
  const lower = col.toLowerCase();
  if (/_rs$|valor|receita|margem|custo|frete|preco|ticket|faturamento|lucro|saldo/.test(lower)) return "currency";
  if (/_pct$|taxa|percent|retencao|conversao|sla|share/.test(lower)) return "percent";
  if (/_min$|tempo|duracao|minutos/.test(lower)) return "minutes";
  return "number";
}

export function isAverageMetric(col: string): boolean {
  const lower = col.toLowerCase();
  return /medio|media|_pct$|taxa|percent|retencao|pico|ticket|_min$|tempo/.test(lower);
}

export function humanizeColumn(col: string): string {
  const dictionary: Record<string, string> = {
    ID_Transmissao: "ID",
    ID_Pedido: "ID",
    Competicao: "Competição",
    Plataforma: "Plataforma",
    Formato: "Formato",
    Pico_Simultaneo: "Pico Simultâneo",
    Visualizacoes_Totais: "Visualizações Totais",
    Tempo_Medio_Min: "Tempo Médio (min)",
    Mensagens_Chat: "Mensagens no Chat",
    Taxa_Retencao_Pct: "Taxa de Retenção (%)",
    Ocorrencia: "Ocorrência",
    Regiao: "Região",
    Bairro: "Bairro",
    Valor_Pedido_RS: "Receita Bruta (R$)",
    Taxa_Plataforma_RS: "Taxa Plataforma (R$)",
    Custo_Frete_RS: "Custo de Frete (R$)",
    Margem_Contribuicao_RS: "Margem de Contribuição (R$)",
    Tempo_Entrega_Min: "Tempo de Entrega (min)",
    Motivo_Atraso: "Motivo do Atraso",
  };
  if (dictionary[col]) return dictionary[col];
  return col
    .replace(/_RS$/i, " (R$)")
    .replace(/_Pct$/i, " (%)")
    .replace(/_Min$/i, " (min)")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatMetricValue(value: number, unit: MetricUnit): string {
  if (unit === "currency") {
    return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (unit === "percent") {
    return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
  }
  if (unit === "minutes") {
    return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} min`;
  }
  return Math.round(value).toLocaleString("pt-BR");
}

export function isAlertRow(row: DataRow, statusCol: string, reasonCol: string): boolean {
  const statusVal = statusCol ? String(row[statusCol] ?? "").toLowerCase() : "";
  if (/atras|alert|crit|erro|falh|cancel|pend|problem|bloque/.test(statusVal)) return true;
  if (typeof row.Margem_Contribuicao_RS === "number" && row.Margem_Contribuicao_RS < 0) return true;
  const reasonVal = reasonCol ? String(row[reasonCol] ?? "").toLowerCase() : "";
  if (reasonVal && !/^(nenhum|nenhuma|ok|normal|-|—|n\/a)$/.test(reasonVal)) return true;
  return false;
}

export function detectSchema(rows: DataRow[]): DatasetSchema {
  if (!rows.length) {
    return {
      columns: [],
      numericCols: [],
      categoryCols: [],
      idCol: "",
      dateCol: "",
      statusCol: "",
      reasonCol: "",
      entityPlural: "Registros",
      domain: "generic",
    };
  }

  const columns = Object.keys(rows[0]);
  const lowerCols = columns.map((c) => c.toLowerCase());
  const allText = `${lowerCols.join(" ")} ${JSON.stringify(rows.slice(0, 5)).toLowerCase()}`;

  let domain: DatasetSchema["domain"] = "generic";
  let entityPlural = "Registros";

  if (/transmissao|competicao|pico_simultaneo|visualizacoes|mensagens_chat|retencao/.test(allText)) {
    domain = "sports";
    entityPlural = "Transmissões";
  } else if (/bairro|frete|entregador|pedido/.test(allText)) {
    domain = "delivery";
    entityPlural = "Pedidos";
  } else if (/consignado|credito|kyc|agencia|cambio|recebiveis/.test(allText)) {
    domain = "banking";
    entityPlural = "Operações";
  } else if (/produto|sku|estoque|carrinho|ecommerce/.test(allText)) {
    domain = "ecommerce";
    entityPlural = "Pedidos / Itens";
  }

  const idCol = columns.find((c) => /^id/i.test(c)) ?? columns[0];
  const dateCol = columns.find((c) => /data|date|dia/i.test(c)) ?? "";
  const statusCol = columns.find((c) => /status|situacao|estado/i.test(c)) ?? "";
  const reasonCol = columns.find((c) => /ocorrencia|motivo|alerta|erro|observacao|problema/i.test(c)) ?? "";

  const numericCols = columns.filter((c) => {
    if ([idCol, dateCol, statusCol, reasonCol].includes(c)) return false;
    const validNums = rows.filter((r) => typeof r[c] === "number").length;
    return validNums >= Math.max(1, Math.floor(rows.length * 0.7));
  });

  const textCandidates = columns.filter(
    (c) => ![idCol, dateCol, statusCol, reasonCol, ...numericCols].includes(c),
  );

  const categoryCols = [...textCandidates].sort((a, b) => {
    const uniqA = new Set(rows.map((r) => String(r[a] ?? ""))).size;
    const uniqB = new Set(rows.map((r) => String(r[b] ?? ""))).size;
    const scoreA = uniqA >= 2 && uniqA <= 20 ? 0 : 1;
    const scoreB = uniqB >= 2 && uniqB <= 20 ? 0 : 1;
    return scoreA - scoreB || uniqA - uniqB;
  });

  return {
    columns,
    numericCols,
    categoryCols,
    idCol,
    dateCol,
    statusCol,
    reasonCol,
    entityPlural,
    domain,
  };
}

export function computeKpis(rows: DataRow[]): Kpis {
  const schema = detectSchema(rows);
  const n = rows.length;
  if (n === 0) {
    return {
      volumePedidos: 0,
      receitaBruta: 0,
      margemTotal: 0,
      custoFreteMedio: 0,
      taxaAtraso: 0,
      tempoMedio: 0,
      dynamicCards: [],
      entityPlural: "Registros",
      alertCount: 0,
    };
  }

  const alertCount = rows.filter((r) => isAlertRow(r, schema.statusCol, schema.reasonCol)).length;
  const alertRate = round2((alertCount / n) * 100);

  const sumCols = schema.numericCols.filter((c) => !isAverageMetric(c));
  const avgCols = schema.numericCols.filter((c) => isAverageMetric(c));
  const orderedMetrics = [...sumCols, ...avgCols];

  const dynamicCards: DynamicKpiItem[] = [
    {
      key: "__count__",
      label: `Total de ${schema.entityPlural}`,
      value: n,
      formatted: n.toLocaleString("pt-BR"),
      sub: `${schema.columns.length} colunas detectadas`,
      unit: "number",
    },
  ];

  for (const col of orderedMetrics.slice(0, 3)) {
    const unit = detectMetricUnit(col);
    const useAvg = isAverageMetric(col);
    const total = rows.reduce((acc, r) => acc + (typeof r[col] === "number" ? (r[col] as number) : 0), 0);
    const val = round2(useAvg ? total / n : total);
    dynamicCards.push({
      key: col,
      label: humanizeColumn(col),
      value: val,
      formatted: formatMetricValue(val, unit),
      sub: useAvg ? "Média por registro" : "Total acumulado",
      unit,
      isNegative: val < 0,
    });
  }

  const timeCol = schema.numericCols.find((c) => /tempo|_min$|duracao/i.test(c));
  const tempoMedio = timeCol
    ? round2(rows.reduce((s, r) => s + (Number(r[timeCol]) || 0), 0) / n)
    : 0;

  dynamicCards.push({
    key: "__alerts__",
    label: schema.domain === "delivery" ? "Taxa de Atraso" : "Alertas / Ocorrências",
    value: alertRate,
    formatted: `${alertRate.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
    sub: timeCol ? `${alertCount} alertas · ${tempoMedio.toFixed(1)} min médio` : `${alertCount} de ${n} registros`,
    unit: "percent",
    isAlert: alertRate > 15,
  });

  const receitaBruta = sumCols[0]
    ? round2(rows.reduce((s, r) => s + (Number(r[sumCols[0]]) || 0), 0))
    : 0;
  const margemTotal = sumCols[1]
    ? round2(rows.reduce((s, r) => s + (Number(r[sumCols[1]]) || 0), 0))
    : 0;
  const custoFreteMedio = avgCols[0]
    ? round2(rows.reduce((s, r) => s + (Number(r[avgCols[0]]) || 0), 0) / n)
    : 0;

  return {
    volumePedidos: n,
    receitaBruta,
    margemTotal,
    custoFreteMedio,
    taxaAtraso: alertRate,
    tempoMedio,
    dynamicCards,
    entityPlural: schema.entityPlural,
    alertCount,
  };
}

export function computeCategoryBreakdown(rows: DataRow[], groupCol: string): CategoryBreakdownItem[] {
  const schema = detectSchema(rows);
  if (!groupCol || !rows.length) return [];

  const map = new Map<string, DataRow[]>();

  for (const r of rows) {
    const key = String(r[groupCol] ?? "Outros") || "Outros";
    const arr = map.get(key) ?? [];
    arr.push(r);
    map.set(key, arr);
  }

  const out: CategoryBreakdownItem[] = [];
  for (const [category, arr] of map) {
    const count = arr.length;
    const alertCount = arr.filter((r) => isAlertRow(r, schema.statusCol, schema.reasonCol)).length;
    const sums: Record<string, number> = {};
    const avgs: Record<string, number> = {};

    for (const numCol of schema.numericCols) {
      const total = arr.reduce((s, r) => s + (typeof r[numCol] === "number" ? (r[numCol] as number) : 0), 0);
      sums[numCol] = round2(total);
      avgs[numCol] = round2(total / count);
    }

    out.push({
      category,
      secondary: "",
      count,
      alertCount,
      alertRate: round2((alertCount / count) * 100),
      sums,
      avgs,
    });
  }

  const mainSumCol = schema.numericCols.find((c) => !isAverageMetric(c)) ?? schema.numericCols[0];
  return out.sort((a, b) => (b.sums[mainSumCol] ?? b.count) - (a.sums[mainSumCol] ?? a.count));
}

export function computeBairroStats(rows: DataRow[]): BairroStat[] {
  const schema = detectSchema(rows);
  const primaryCol = schema.categoryCols[0] ?? "";
  const breakdown = computeCategoryBreakdown(rows, primaryCol);
  const sumCols = schema.numericCols.filter((c) => !isAverageMetric(c));
  const avgCols = schema.numericCols.filter((c) => isAverageMetric(c));
  const timeCol = schema.numericCols.find((c) => /tempo|_min$|duracao/i.test(c)) ?? avgCols[0];

  return breakdown.map((item) => ({
    bairro: item.category,
    regiao: "",
    totalPedidos: item.count,
    gmv: sumCols[0] ? item.sums[sumCols[0]] ?? 0 : item.count,
    freteMedio: avgCols[0] ? item.avgs[avgCols[0]] ?? 0 : 0,
    freteTotal: avgCols[0] ? item.sums[avgCols[0]] ?? 0 : 0,
    margemTotal: sumCols[1] ? item.sums[sumCols[1]] ?? 0 : sumCols[0] ? item.sums[sumCols[0]] ?? 0 : 0,
    margemMedia: sumCols[1] ? item.avgs[sumCols[1]] ?? 0 : 0,
    taxaAtraso: item.alertRate,
    tempoMedio: timeCol ? item.avgs[timeCol] ?? 0 : 0,
  }));
}

export function computeRegiaoStats(rows: DataRow[]): RegiaoStat[] {
  const schema = detectSchema(rows);
  const secondaryCol = schema.categoryCols[1] ?? schema.categoryCols[0] ?? "";
  const breakdown = computeCategoryBreakdown(rows, secondaryCol);
  const sumCols = schema.numericCols.filter((c) => !isAverageMetric(c));
  const avgCols = schema.numericCols.filter((c) => isAverageMetric(c));
  const timeCol = schema.numericCols.find((c) => /tempo|_min$|duracao/i.test(c)) ?? avgCols[0];

  return breakdown.map((item) => ({
    regiao: item.category,
    totalPedidos: item.count,
    gmv: sumCols[0] ? item.sums[sumCols[0]] ?? 0 : item.count,
    freteMedio: avgCols[0] ? item.avgs[avgCols[0]] ?? 0 : 0,
    margemTotal: sumCols[1] ? item.sums[sumCols[1]] ?? 0 : 0,
    margemMedia: sumCols[1] ? item.avgs[sumCols[1]] ?? 0 : 0,
    taxaAtraso: item.alertRate,
    tempoMedio: timeCol ? item.avgs[timeCol] ?? 0 : 0,
  }));
}

export function computeMotivoStats(rows: DataRow[]): MotivoStat[] {
  const schema = detectSchema(rows);
  if (!schema.reasonCol) return [];
  const timeCol = schema.numericCols.find((c) => /tempo|_min$|duracao/i.test(c));

  const alerts = rows.filter((r) => isAlertRow(r, schema.statusCol, schema.reasonCol));
  const map = new Map<string, DataRow[]>();
  for (const r of alerts) {
    const reason = String(r[schema.reasonCol] ?? "").trim();
    if (!reason || /^(nenhum|nenhuma|ok|normal|-|—)$/i.test(reason)) continue;
    const arr = map.get(reason) ?? [];
    arr.push(r);
    map.set(reason, arr);
  }

  const out: MotivoStat[] = [];
  for (const [motivo, arr] of map) {
    const n = arr.length;
    const tempoTotal = timeCol ? arr.reduce((s, r) => s + (Number(r[timeCol]) || 0), 0) : 0;
    out.push({
      motivo,
      totalPedidos: n,
      taxaAtraso: round2((n / rows.length) * 100),
      tempoMedio: timeCol ? round2(tempoTotal / n) : 0,
    });
  }
  return out.sort((a, b) => b.totalPedidos - a.totalPedidos);
}

export function buildAiContext(rows: DataRow[]): AiContext {
  const schema = detectSchema(rows);
  const kpis = computeKpis(rows);
  const bairros = computeBairroStats(rows);
  const breakdownByCategory: Record<string, CategoryBreakdownItem[]> = {};

  for (const catCol of schema.categoryCols.slice(0, 3)) {
    breakdownByCategory[catCol] = computeCategoryBreakdown(rows, catCol);
  }

  const hasNegativeMargin = rows.some(
    (r) => typeof r.Margem_Contribuicao_RS === "number" && r.Margem_Contribuicao_RS < 0,
  );

  const bairrosCriticos = hasNegativeMargin
    ? bairros.filter((b) => b.margemTotal < 0)
    : bairros.filter((b) => b.taxaAtraso > 15);

  const alertRows = rows.filter((r) => isAlertRow(r, schema.statusCol, schema.reasonCol));

  return {
    kpis,
    regioes: computeRegiaoStats(rows),
    bairros,
    motivos: computeMotivoStats(rows),
    bairrosCriticos,
    schema,
    breakdownByCategory,
    sampleRows: rows.slice(0, 12),
    alertRows,
    allRows: rows.slice(0, 100),
  };
}