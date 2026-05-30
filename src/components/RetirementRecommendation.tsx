import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowDownToLine, ClipboardCopy, ShoppingCart, Shield, Coins, Rocket } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { toast } from "sonner";

interface Inv {
  id: string;
  ticker: string;
  asset_type: "STOCK" | "FII" | "FIXED" | "CRYPTO";
  quantity: number;
  average_price: number;
}
interface Price { ticker: string; asset_type: string; price: number }
type PillarKey = "base" | "yields" | "growth";

const PILLAR_META: Record<PillarKey, { label: string; icon: typeof Shield; color: string; types: string[] }> = {
  base:   { label: "Base de Resiliência",      icon: Shield, color: "hsl(var(--chart-2))", types: ["FIXED"] },
  yields: { label: "Máquina de Renda Passiva", icon: Coins,  color: "hsl(var(--gold))",    types: ["FII"] },
  growth: { label: "Turbo de Crescimento",     icon: Rocket, color: "hsl(var(--primary))", types: ["STOCK", "CRYPTO"] },
};

function pillarOf(type: string): PillarKey {
  if (PILLAR_META.base.types.includes(type)) return "base";
  if (PILLAR_META.yields.types.includes(type)) return "yields";
  return "growth";
}

interface Props {
  invs: Inv[];
  prices: Price[];
  alloc: { base: number; yields: number; growth: number };
  aporte: number;
}

export function RetirementRecommendation({ invs, prices, alloc, aporte }: Props) {
  const priceMap = useMemo(
    () => new Map(prices.map((p) => [`${p.ticker}|${p.asset_type}`, Number(p.price)])),
    [prices],
  );

  const totalAlloc = alloc.base + alloc.yields + alloc.growth;
  const norm: Record<PillarKey, number> = {
    base: totalAlloc > 0 ? alloc.base / totalAlloc : 0,
    yields: totalAlloc > 0 ? alloc.yields / totalAlloc : 0,
    growth: totalAlloc > 0 ? alloc.growth / totalAlloc : 0,
  };

  const data = useMemo(() => {
    // Per-asset position with pillar
    const assets = invs.map((a) => {
      const px = priceMap.get(`${a.ticker}|${a.asset_type}`) ?? Number(a.average_price);
      const position = px * Number(a.quantity);
      return { ticker: a.ticker, type: a.asset_type, price: px, position, pillar: pillarOf(a.asset_type) };
    });

    const totalCurrent = assets.reduce((s, a) => s + a.position, 0);
    const totalAfter = totalCurrent + aporte;

    const pillars = (Object.keys(PILLAR_META) as PillarKey[]).map((k) => {
      const items = assets.filter((a) => a.pillar === k);
      const current = items.reduce((s, i) => s + i.position, 0);
      const currentPct = totalAfter > 0 ? (current / totalAfter) * 100 : 0;
      const targetPct = norm[k] * 100;
      const targetValue = norm[k] * totalAfter;
      const gap = Math.max(0, targetValue - current);
      const gapPct = targetPct - currentPct;
      return { key: k, ...PILLAR_META[k], items, current, currentPct, targetPct, targetValue, gap, gapPct };
    });

    // Distribute aporte proportionally to pillar gaps
    const totalGap = pillars.reduce((s, p) => s + p.gap, 0);
    const ranked = pillars
      .map((p) => ({ ...p, aporteAlloc: totalGap > 0 ? (p.gap / totalGap) * aporte : 0 }))
      .sort((a, b) => b.gapPct - a.gapPct);

    // Within each pillar, distribute to existing holdings proportionally to their position
    // (fallback: equal split if no holdings yet)
    const orders = ranked.flatMap((p) => {
      if (p.aporteAlloc <= 0) return [];
      const subtotal = p.items.reduce((s, i) => s + i.position, 0);
      const items = p.items.length > 0 ? p.items : [];
      return items.map((i) => {
        const share = subtotal > 0 ? i.position / subtotal : 1 / items.length;
        const value = p.aporteAlloc * share;
        const qty = i.price > 0 ? Math.floor(value / i.price) : null;
        return { pillar: p.key, pillarLabel: p.label, color: p.color, ticker: i.ticker, price: i.price, value, qty };
      });
    });

    return { pillars: ranked, orders, totalCurrent, totalAfter };
  }, [invs, priceMap, norm, aporte]);

  const totalExec = data.orders.reduce((s, o) => s + (o.qty && o.price ? o.qty * o.price : 0), 0);
  const sobra = aporte - totalExec;

  const copy = () => {
    const lines = [
      `Recomendação de aporte (Aposentadoria) — ${formatBRL(aporte)}`,
      ...data.pillars.map(
        (p) => `[${p.label}] atual ${p.currentPct.toFixed(1)}% / meta ${p.targetPct.toFixed(1)}% → ${formatBRL(p.aporteAlloc)}`,
      ),
      "",
      ...data.orders.map((o) =>
        o.qty && o.price
          ? `• ${o.ticker} (${o.pillarLabel}): ${o.qty} cotas @ ${formatBRL(o.price)} = ${formatBRL(o.qty * o.price)}`
          : `• ${o.ticker} (${o.pillarLabel}): ${formatBRL(o.value)} (sem cotação)`,
      ),
      `Total executável: ${formatBRL(totalExec)} · Sobra: ${formatBRL(sobra)}`,
    ].join("\n");
    navigator.clipboard.writeText(lines);
    toast.success("Recomendação copiada");
  };

  if (aporte <= 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-primary" /> Recomendação de compra do mês
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Defina um aporte mensal acima para gerar a recomendação.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-primary" /> Recomendação de compra do mês
          <Badge variant="outline" className="ml-2 text-[10px]">com base no desvio dos pilares</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Pillar ranking */}
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <ArrowDownToLine className="h-3 w-3" /> Pilares mais defasados primeiro
          </div>
          {data.pillars.map((p, idx) => {
            const Icon = p.icon;
            const below = p.gapPct > 0.5;
            const above = p.gapPct < -0.5;
            return (
              <div key={p.key} className="rounded-md border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground w-5">#{idx + 1}</span>
                    <Icon className="h-4 w-4" style={{ color: p.color }} />
                    <span className="font-semibold">{p.label}</span>
                    <Badge variant="outline" className={below ? "text-loss border-loss/40" : above ? "text-gain border-gain/40" : ""}>
                      {p.currentPct.toFixed(1)}% / meta {p.targetPct.toFixed(1)}%
                    </Badge>
                  </div>
                  <span className="text-sm font-semibold text-primary">{formatBRL(p.aporteAlloc)}</span>
                </div>
                <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, p.currentPct)}%`, background: p.color }} />
                  <div className="absolute inset-y-0 w-[2px] bg-gold" style={{ left: `${Math.min(100, p.targetPct)}%` }} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div><div className="text-muted-foreground">Atual</div><div className="font-medium">{formatBRL(p.current)}</div></div>
                  <div><div className="text-muted-foreground">Alvo</div><div className="font-medium">{formatBRL(p.targetValue)}</div></div>
                  <div><div className="text-muted-foreground">Falta</div><div className={`font-medium ${p.gap > 0 ? "text-loss" : "text-gain"}`}>{formatBRL(p.gap)}</div></div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Order table */}
        {data.orders.length > 0 ? (
          <div className="rounded-md border border-primary/30 bg-primary/5 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-primary" /> Ordem sugerida por ativo
              </div>
              <Button size="sm" variant="outline" onClick={copy}>
                <ClipboardCopy className="h-3.5 w-3.5" /> Copiar
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr className="border-b border-border/50">
                    <th className="text-left py-1.5">Ticker</th>
                    <th className="text-left py-1.5">Pilar</th>
                    <th className="text-right py-1.5">Cotas</th>
                    <th className="text-right py-1.5">Preço</th>
                    <th className="text-right py-1.5">R$ ordem</th>
                    <th className="text-right py-1.5">R$ alvo</th>
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((o) => (
                    <tr key={`${o.pillar}-${o.ticker}`} className="border-b border-border/30 last:border-0">
                      <td className="py-1.5 font-semibold">{o.ticker}</td>
                      <td className="py-1.5"><span className="text-[10px]" style={{ color: o.color }}>{o.pillarLabel}</span></td>
                      <td className="py-1.5 text-right">{o.qty ?? "—"}</td>
                      <td className="py-1.5 text-right">{o.price > 0 ? formatBRL(o.price) : "—"}</td>
                      <td className="py-1.5 text-right font-medium text-primary">
                        {o.qty && o.price ? formatBRL(o.qty * o.price) : "—"}
                      </td>
                      <td className="py-1.5 text-right text-muted-foreground">{formatBRL(o.value)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-semibold">
                    <td className="pt-2" colSpan={4}>Total executável</td>
                    <td className="pt-2 text-right text-primary">{formatBRL(totalExec)}</td>
                    <td className="pt-2 text-right">{formatBRL(aporte)}</td>
                  </tr>
                  <tr className="text-muted-foreground">
                    <td className="pt-1" colSpan={4}>Sobra em caixa</td>
                    <td className={`pt-1 text-right ${sobra >= 0 ? "text-gain" : "text-loss"}`}>{formatBRL(sobra)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Distribuição dentro de cada pilar é proporcional à posição atual de cada ativo. Pilares sem ativos cadastrados ainda não geram ordens — adicione ao menos um ativo do tipo correspondente em <code>investments</code>.
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground text-center py-2">
            Nenhum ativo cadastrado nos pilares prioritários — adicione posições em <code>investments</code> para gerar ordens.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
