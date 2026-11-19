import type { Pedido } from "@/data/sampleData";

export interface Kpis {
  volumePedidos: number;
  receitaBruta: number;
  margemTotal: number;
  custoFreteMedio: number;
  taxaAtraso: number;
  tempoMedio: number;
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

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeKpis(pedidos: Pedido[]): Kpis {
  const n = pedidos.length;
  if (n === 0) return { volumePedidos: 0, receitaBruta: 0, margemTotal: 0, custoFreteMedio: 0, taxaAtraso: 0, tempoMedio: 0 };
  const receitaBruta = pedidos.reduce((s, p) => s + num(p.Valor_Pedido_RS), 0);
  const margemTotal = pedidos.reduce((s, p) => s + num(p.Margem_Contribuicao_RS), 0);
  const freteTotal = pedidos.reduce((s, p) => s + num(p.Custo_Frete_RS), 0);
  const atrasados = pedidos.filter((p) => String(p.Status).toLowerCase() === "atrasado").length;
  const tempoTotal = pedidos.reduce((s, p) => s + num(p.Tempo_Entrega_Min), 0);
  return {
    volumePedidos: n,
    receitaBruta: round2(receitaBruta),
    margemTotal: round2(margemTotal),
    custoFreteMedio: round2(freteTotal / n),
    taxaAtraso: round2((atrasados / n) * 100),
    tempoMedio: round2(tempoTotal / n),
  };
}

export function computeBairroStats(pedidos: Pedido[]): BairroStat[] {
  const map = new Map<string, Pedido[]>();
  for (const p of pedidos) {
    const arr = map.get(p.Bairro) ?? [];
    arr.push(p);
    map.set(p.Bairro, arr);
  }
  const out: BairroStat[] = [];
  for (const [bairro, arr] of map) {
    const n = arr.length;
    const gmv = arr.reduce((s, p) => s + num(p.Valor_Pedido_RS), 0);
    const freteTotal = arr.reduce((s, p) => s + num(p.Custo_Frete_RS), 0);
    const margemTotal = arr.reduce((s, p) => s + num(p.Margem_Contribuicao_RS), 0);
    const atrasados = arr.filter((p) => String(p.Status).toLowerCase() === "atrasado").length;
    const tempoTotal = arr.reduce((s, p) => s + num(p.Tempo_Entrega_Min), 0);
    out.push({
      bairro,
      regiao: arr[0].Regiao,
      totalPedidos: n,
      gmv: round2(gmv),
      freteMedio: round2(freteTotal / n),
      freteTotal: round2(freteTotal),
      margemTotal: round2(margemTotal),
      margemMedia: round2(margemTotal / n),
      taxaAtraso: round2((atrasados / n) * 100),
      tempoMedio: round2(tempoTotal / n),
    });
  }
  return out.sort((a, b) => b.margemTotal - a.margemTotal);
}

export function computeRegiaoStats(pedidos: Pedido[]): RegiaoStat[] {
  const map = new Map<string, Pedido[]>();
  for (const p of pedidos) {
    const arr = map.get(p.Regiao) ?? [];
    arr.push(p);
    map.set(p.Regiao, arr);
  }
  const out: RegiaoStat[] = [];
  for (const [regiao, arr] of map) {
    const n = arr.length;
    const gmv = arr.reduce((s, p) => s + num(p.Valor_Pedido_RS), 0);
    const freteTotal = arr.reduce((s, p) => s + num(p.Custo_Frete_RS), 0);
    const margemTotal = arr.reduce((s, p) => s + num(p.Margem_Contribuicao_RS), 0);
    const atrasados = arr.filter((p) => String(p.Status).toLowerCase() === "atrasado").length;
    const tempoTotal = arr.reduce((s, p) => s + num(p.Tempo_Entrega_Min), 0);
    out.push({
      regiao,
      totalPedidos: n,
      gmv: round2(gmv),
      freteMedio: round2(freteTotal / n),
      margemTotal: round2(margemTotal),
      margemMedia: round2(margemTotal / n),
      taxaAtraso: round2((atrasados / n) * 100),
      tempoMedio: round2(tempoTotal / n),
    });
  }
  return out.sort((a, b) => b.gmv - a.gmv);
}

export function computeMotivoStats(pedidos: Pedido[]): MotivoStat[] {
  const atrasados = pedidos.filter((p) => String(p.Status).toLowerCase() === "atrasado" && p.Motivo_Atraso);
  const map = new Map<string, Pedido[]>();
  for (const p of atrasados) {
    const arr = map.get(p.Motivo_Atraso) ?? [];
    arr.push(p);
    map.set(p.Motivo_Atraso, arr);
  }
  const out: MotivoStat[] = [];
  for (const [motivo, arr] of map) {
    const n = arr.length;
    const tempoTotal = arr.reduce((s, p) => s + num(p.Tempo_Entrega_Min), 0);
    out.push({ motivo, totalPedidos: n, taxaAtraso: round2((n / pedidos.length) * 100), tempoMedio: round2(tempoTotal / n) });
  }
  return out.sort((a, b) => b.totalPedidos - a.totalPedidos);
}

export interface AiContext {
  kpis: Kpis;
  regioes: RegiaoStat[];
  bairros: BairroStat[];
  motivos: MotivoStat[];
  bairrosCriticos: BairroStat[];
}

export function buildAiContext(pedidos: Pedido[]): AiContext {
  const kpis = computeKpis(pedidos);
  const bairros = computeBairroStats(pedidos);
  return {
    kpis,
    regioes: computeRegiaoStats(pedidos),
    bairros,
    motivos: computeMotivoStats(pedidos),
    bairrosCriticos: bairros.filter((b) => b.margemTotal < 0),
  };
}

function num(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", "."));
  return isNaN(n) ? 0 : n;
}

export function normalizePedido(raw: Record<string, unknown>): Pedido {
  const get = (keys: string[]) => {
    for (const k of keys) {
      for (const rk of Object.keys(raw)) {
        if (rk.toLowerCase().replace(/\s+/g, "_") === k.toLowerCase()) return raw[rk];
      }
    }
    return "";
  };
  return {
    ID_Pedido: String(get(["ID_Pedido", "ID", "Pedido"]) || ""),
    Data: String(get(["Data"]) || ""),
    Regiao: String(get(["Regiao", "Regiao", "Regi\u00e3o"]) || ""),
    Bairro: String(get(["Bairro"]) || ""),
    Categoria: String(get(["Categoria"]) || ""),
    Valor_Pedido_RS: num(get(["Valor_Pedido_RS", "Valor_Pedido"])),
    Taxa_Plataforma_RS: num(get(["Taxa_Plataforma_RS", "Taxa_Plataforma"])),
    Custo_Frete_RS: num(get(["Custo_Frete_RS", "Custo_Frete"])),
    Margem_Contribuicao_RS: num(get(["Margem_Contribuicao_RS", "Margem_Contribuicao", "Margem"])),
    Tempo_Entrega_Min: num(get(["Tempo_Entrega_Min", "Tempo_Entrega"])),
    Status: String(get(["Status"]) || "Entregue"),
    Motivo_Atraso: String(get(["Motivo_Atraso"]) || ""),
  };
}
