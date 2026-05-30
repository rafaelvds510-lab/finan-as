import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Target, ArrowDownToLine, ClipboardCopy, ShoppingCart } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { toast } from "sonner";

interface Target { id: string; ticker: string; target_pct: number }
interface PositionRow { ticker: string; position: number; current: number }

export function TargetAllocation({ rows }: { rows: PositionRow[] }) {
  const session = useSession();
  const [targets, setTargets] = useState<Target[]>([]);
  const [ticker, setTicker] = useState("");
  const [pct, setPct] = useState("");
  const [aporte, setAporte] = useState("");

  const load = async () => {
    const { data } = await supabase
      .from("allocation_targets")
      .select("*")
      .eq("user_id", session.user.id)
      .order("target_pct", { ascending: false });
    setTargets((data as Target[]) || []);
  };

  useEffect(() => { void load(); }, [session.user.id]);

  const add = async () => {
    const p = parseFloat(pct);
    if (!ticker.trim() || isNaN(p) || p <= 0) { toast.error("Informe ticker e % válida"); return; }
    const { error } = await supabase.from("allocation_targets").upsert({
      user_id: session.user.id,
      ticker: ticker.trim().toUpperCase(),
      target_pct: p,
    }, { onConflict: "user_id,ticker" });
    if (error) { toast.error(error.message); return; }
    setTicker(""); setPct("");
    void load();
  };

  const remove = async (id: string) => {
    await supabase.from("allocation_targets").delete().eq("id", id);
    void load();
  };

  const totalPct = targets.reduce((s, t) => s + Number(t.target_pct), 0);
  const totalPosition = rows.reduce((s, r) => s + r.position, 0);
  const aporteValue = parseFloat(aporte) || 0;
  const totalAfter = totalPosition + aporteValue;

  const ranking = useMemo(() => {
    const ranked = targets.map((t) => {
      const owned = rows.find((r) => r.ticker.toUpperCase() === t.ticker.toUpperCase());
      const current = owned?.position || 0;
      const currentPct = totalAfter > 0 ? (current / totalAfter) * 100 : 0;
      const targetValue = (Number(t.target_pct) / 100) * totalAfter;
      const gap = targetValue - current; // R$ que falta
      const gapPct = Number(t.target_pct) - currentPct;
      return {
        ...t,
        price: owned?.current || 0,
        current,
        currentPct,
        targetValue,
        gap: Math.max(0, gap),
        gapPct,
      };
    }).sort((a, b) => b.gapPct - a.gapPct);

    const totalGap = ranked.reduce((s, r) => s + r.gap, 0);
    return ranked.map((r) => {
      const aporteAlloc = totalGap > 0 ? (r.gap / totalGap) * aporteValue : 0;
      const qty = r.price > 0 ? Math.floor(aporteAlloc / r.price) : null;
      return { ...r, aporteAlloc, qty };
    });
  }, [targets, rows, aporteValue, totalAfter]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" /> Alocação alvo & ranking de compra
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Form */}
        <div className="grid gap-2 sm:grid-cols-[1fr_120px_120px_auto]">
          <div>
            <Label className="text-xs text-muted-foreground">Ticker</Label>
            <Input placeholder="VALE3" value={ticker} onChange={(e) => setTicker(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Meta %</Label>
            <Input type="number" step="0.5" min="0" max="100" value={pct} onChange={(e) => setPct(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Aporte mensal</Label>
            <Input type="number" step="50" min="0" placeholder="1500" value={aporte} onChange={(e) => setAporte(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button onClick={add} className="w-full"><Plus className="h-4 w-4" />Salvar meta</Button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Soma das metas: <span className={totalPct === 100 ? "text-gain font-semibold" : "text-foreground font-semibold"}>{totalPct.toFixed(1)}%</span> {totalPct !== 100 && totalPct > 0 && <span className="text-loss">(ideal 100%)</span>}</span>
          {aporteValue > 0 && <span>Posição após aporte: <span className="font-semibold text-foreground">{formatBRL(totalAfter)}</span></span>}
        </div>

        {ranking.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Cadastre suas metas (ex: VALE3 20%, BBSE3 15%, DIRR3 15%, LREN3 10%, BBAS3 20%, ITUB4 10%, PETR4 10%).
          </p>
        ) : (
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <ArrowDownToLine className="h-3 w-3" /> Prioridade de compra (mais abaixo da meta primeiro)
            </div>
            {ranking.map((r, idx) => {
              const below = r.gapPct > 0.5;
              const above = r.gapPct < -0.5;
              return (
                <div key={r.id} className="rounded-md border p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground w-5">#{idx + 1}</span>
                      <span className="font-semibold">{r.ticker}</span>
                      <Badge variant="outline" className={below ? "text-loss border-loss/40" : above ? "text-gain border-gain/40" : ""}>
                        {r.currentPct.toFixed(1)}% / meta {Number(r.target_pct).toFixed(1)}%
                      </Badge>
                    </div>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(r.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {/* barra */}
                  <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                    <div className="absolute inset-y-0 left-0 bg-primary rounded-full" style={{ width: `${Math.min(100, r.currentPct)}%` }} />
                    <div className="absolute inset-y-0 w-[2px] bg-gold" style={{ left: `${Math.min(100, Number(r.target_pct))}%` }} />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div><div className="text-muted-foreground">Atual</div><div className="font-medium">{formatBRL(r.current)}</div></div>
                    <div><div className="text-muted-foreground">Alvo</div><div className="font-medium">{formatBRL(r.targetValue)}</div></div>
                    <div><div className="text-muted-foreground">Falta</div><div className={`font-medium ${r.gap > 0 ? "text-loss" : "text-gain"}`}>{formatBRL(r.gap)}</div></div>
                    {aporteValue > 0 && (
                      <div>
                        <div className="text-muted-foreground">Aportar</div>
                        <div className="font-semibold text-primary">
                          {formatBRL(r.aporteAlloc)}
                          {r.qty !== null && r.aporteAlloc > 0 && r.price > 0 && (
                            <span className="text-muted-foreground font-normal"> · ~{r.qty} cotas</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {aporteValue > 0 && ranking.some((r) => r.aporteAlloc > 0) && (
          <OrderSummary
            aporte={aporteValue}
            items={ranking
              .filter((r) => r.aporteAlloc > 0)
              .map((r) => ({ ticker: r.ticker, value: r.aporteAlloc, qty: r.qty, price: r.price }))}
          />
        )}
      </CardContent>
    </Card>
  );
}

function OrderSummary({
  aporte,
  items,
}: {
  aporte: number;
  items: { ticker: string; value: number; qty: number | null; price: number }[];
}) {
  const totalExec = items.reduce((s, i) => s + (i.qty && i.price ? i.qty * i.price : 0), 0);
  const sobra = aporte - totalExec;

  const copy = () => {
    const lines = [
      `Ordem de aporte — ${formatBRL(aporte)}`,
      ...items.map((i) =>
        i.qty && i.price
          ? `• ${i.ticker}: ${i.qty} cotas @ ${formatBRL(i.price)} = ${formatBRL(i.qty * i.price)}`
          : `• ${i.ticker}: ${formatBRL(i.value)} (sem cotação)`,
      ),
      `Total executável: ${formatBRL(totalExec)} · Sobra: ${formatBRL(sobra)}`,
    ].join("\n");
    navigator.clipboard.writeText(lines);
    toast.success("Resumo copiado");
  };

  return (
    <div className="rounded-md border border-primary/30 bg-primary/5 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-primary" /> Resumo do aporte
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
              <th className="text-right py-1.5">Cotas</th>
              <th className="text-right py-1.5">Preço</th>
              <th className="text-right py-1.5">R$ ordem</th>
              <th className="text-right py-1.5">R$ alvo</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.ticker} className="border-b border-border/30 last:border-0">
                <td className="py-1.5 font-semibold">{i.ticker}</td>
                <td className="py-1.5 text-right">{i.qty ?? "—"}</td>
                <td className="py-1.5 text-right">{i.price > 0 ? formatBRL(i.price) : "—"}</td>
                <td className="py-1.5 text-right font-medium text-primary">
                  {i.qty && i.price ? formatBRL(i.qty * i.price) : "—"}
                </td>
                <td className="py-1.5 text-right text-muted-foreground">{formatBRL(i.value)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td className="pt-2">Total</td>
              <td></td>
              <td></td>
              <td className="pt-2 text-right text-primary">{formatBRL(totalExec)}</td>
              <td className="pt-2 text-right">{formatBRL(aporte)}</td>
            </tr>
            <tr className="text-muted-foreground">
              <td className="pt-1">Sobra em caixa</td>
              <td colSpan={3}></td>
              <td className={`pt-1 text-right ${sobra >= 0 ? "text-gain" : "text-loss"}`}>{formatBRL(sobra)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
