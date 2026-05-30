import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, TrendingUp, Coins } from "lucide-react";
import { formatBRL, formatNumber } from "@/lib/format";

// Setor + foco por ticker (ranking Maio/2026)
export const TICKER_META: Record<string, { sector: "Commodities" | "Financeiro" | "Construção" | "Consumo"; focus: "Yields" | "Growth"; gold?: boolean }> = {
  PETR4: { sector: "Commodities", focus: "Yields", gold: true },
  VALE3: { sector: "Commodities", focus: "Yields" },
  PRIO3: { sector: "Commodities", focus: "Growth" },
  BBAS3: { sector: "Financeiro", focus: "Yields", gold: true },
  ITUB4: { sector: "Financeiro", focus: "Yields" },
  BBSE3: { sector: "Financeiro", focus: "Yields", gold: true },
  BBDC4: { sector: "Financeiro", focus: "Yields" },
  DIRR3: { sector: "Construção", focus: "Yields", gold: true },
  CYRE3: { sector: "Construção", focus: "Growth" },
  MRVE3: { sector: "Construção", focus: "Growth" },
  LREN3: { sector: "Consumo", focus: "Growth", gold: true },
  WEGE3: { sector: "Consumo", focus: "Growth" },
};

const TARGET_ALLOC: Record<string, number> = {
  Commodities: 0.35,
  Financeiro: 0.35,
  Construção: 0.20,
  Consumo: 0.10,
};

const SECTOR_COLOR: Record<string, string> = {
  Commodities: "hsl(var(--chart-1))",
  Financeiro: "hsl(var(--chart-2))",
  Construção: "hsl(var(--chart-3))",
  Consumo: "hsl(var(--chart-4))",
};

interface Row {
  ticker: string;
  position: number;
  current: number;
}

export function AporteRebalance({ rows }: { rows: Row[] }) {
  const [aporte, setAporte] = useState("");
  const value = parseFloat(aporte) || 0;

  const result = useMemo(() => {
    const stockRows = rows.filter((r) => TICKER_META[r.ticker.toUpperCase()]);
    const totalCurrent = stockRows.reduce((s, r) => s + r.position, 0);
    const totalAfter = totalCurrent + value;

    const sectorCurrent: Record<string, number> = { Commodities: 0, Financeiro: 0, Construção: 0, Consumo: 0 };
    stockRows.forEach((r) => {
      const meta = TICKER_META[r.ticker.toUpperCase()];
      sectorCurrent[meta.sector] += r.position;
    });

    const sectors = Object.keys(TARGET_ALLOC).map((sec) => {
      const target = TARGET_ALLOC[sec] * totalAfter;
      const gap = Math.max(0, target - sectorCurrent[sec]);
      return { sector: sec, current: sectorCurrent[sec], target, gap };
    });

    const totalGap = sectors.reduce((s, x) => s + x.gap, 0);
    // Distribui o aporte proporcional ao gap (rebalanceamento)
    sectors.forEach((s) => {
      (s as any).suggested = totalGap > 0 ? (s.gap / totalGap) * value : TARGET_ALLOC[s.sector] * value;
    });

    // Sugere tickers por setor (prioriza gold/yields se possui dividendos foco; growth caso contrário)
    const suggestions = sectors
      .filter((s) => (s as any).suggested > 0)
      .map((s) => {
        const candidates = Object.entries(TICKER_META)
          .filter(([_, m]) => m.sector === s.sector)
          .map(([tk, m]) => {
            const owned = stockRows.find((r) => r.ticker.toUpperCase() === tk);
            return { ticker: tk, meta: m, price: owned?.current || 0, owned: !!owned };
          })
          // prioriza: gold > já tem cotação > qualquer
          .sort((a, b) => Number(!!b.meta.gold) - Number(!!a.meta.gold) || Number(b.owned) - Number(a.owned));

        const picks = candidates.slice(0, 2);
        const perTicker = (s as any).suggested / picks.length;
        return {
          sector: s.sector,
          alloc: (s as any).suggested,
          picks: picks.map((p) => ({
            ...p,
            valueAlloc: perTicker,
            qty: p.price > 0 ? Math.floor(perTicker / p.price) : null,
          })),
        };
      });

    return { sectors, suggestions, totalCurrent, totalAfter };
  }, [rows, value]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" /> Aporte do mês — sugestão de rebalanceamento
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-[180px]">
            <Label className="text-xs text-muted-foreground">Quanto vai investir este mês?</Label>
            <Input
              type="number"
              min="0"
              step="50"
              placeholder="Ex: 1500"
              value={aporte}
              onChange={(e) => setAporte(e.target.value)}
            />
          </div>
          {value > 0 && (
            <div className="text-xs text-muted-foreground">
              Posição total após aporte: <span className="font-semibold text-foreground">{formatBRL(result.totalAfter)}</span>
            </div>
          )}
        </div>

        {/* Barras de alocação atual vs meta */}
        <div className="space-y-2">
          {result.sectors.map((s) => {
            const pctCurrent = result.totalAfter > 0 ? (s.current / result.totalAfter) * 100 : 0;
            const pctTarget = TARGET_ALLOC[s.sector] * 100;
            return (
              <div key={s.sector}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium">{s.sector}</span>
                  <span className="text-muted-foreground">
                    {pctCurrent.toFixed(0)}% / meta {pctTarget.toFixed(0)}%
                  </span>
                </div>
                <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${Math.min(100, pctCurrent)}%`, background: SECTOR_COLOR[s.sector] }}
                  />
                  <div
                    className="absolute inset-y-0 w-[2px] bg-foreground/60"
                    style={{ left: `${pctTarget}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {value > 0 && result.suggestions.length > 0 && (
          <div className="space-y-3 pt-2 border-t">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Distribuição sugerida</p>
            {result.suggestions.map((s) => (
              <div key={s.sector} className="rounded-md border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" style={{ borderColor: SECTOR_COLOR[s.sector], color: SECTOR_COLOR[s.sector] }}>
                    {s.sector}
                  </Badge>
                  <span className="text-sm font-semibold">{formatBRL(s.alloc)}</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {s.picks.map((p) => (
                    <div key={p.ticker} className="flex items-center justify-between text-sm bg-muted/40 rounded px-2 py-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{p.ticker}</span>
                        {p.meta.gold && <Badge className="bg-gold text-gold-foreground hover:bg-gold/90 text-[10px] px-1.5">★</Badge>}
                        {p.meta.focus === "Yields" ? (
                          <Coins className="h-3 w-3 text-gold" />
                        ) : (
                          <TrendingUp className="h-3 w-3 text-gain" />
                        )}
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-medium">{formatBRL(p.valueAlloc)}</div>
                        <div className="text-muted-foreground">
                          {p.qty !== null ? `~${formatNumber(p.qty, 0)} cotas` : "sem cotação"}
                          {p.price > 0 && ` @ ${formatBRL(p.price)}`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-[11px] text-muted-foreground">
              ★ = alerta dourado (performance destacada Mai/2026). <Coins className="inline h-3 w-3 text-gold" /> Yields •{" "}
              <TrendingUp className="inline h-3 w-3 text-gain" /> Crescimento. Quantidades arredondadas para baixo.
            </p>
          </div>
        )}

        {value > 0 && result.suggestions.length === 0 && (
          <p className="text-sm text-muted-foreground">Carteira já balanceada — distribuindo proporcional à meta.</p>
        )}
      </CardContent>
    </Card>
  );
}
