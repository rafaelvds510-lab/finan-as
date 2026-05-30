import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Save, Trash2, FolderOpen, GitCompare, Layers } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { toast } from "sonner";
import {
  Line,
  LineChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ScenarioState {
  aporte: number;
  years: number;
  inflation: number;
  alloc: { base: number; yields: number; growth: number };
}

export interface Scenario {
  id: string;
  name: string;
  aporte: number;
  years: number;
  inflation: number;
  alloc_base: number;
  alloc_yields: number;
  alloc_growth: number;
  created_at: string;
}

interface Props {
  current: ScenarioState;
  currentCapital: number;
  onLoad: (s: ScenarioState) => void;
}

const PILLAR_RETURN = { base: 9, yields: 11, growth: 14 };

function project(s: ScenarioState, capital: number) {
  const total = s.alloc.base + s.alloc.yields + s.alloc.growth;
  if (total <= 0) return { final: capital, real: capital, contributed: capital, points: [] as { year: string; nominal: number }[] };
  const norm = { base: s.alloc.base / total, yields: s.alloc.yields / total, growth: s.alloc.growth / total };
  const wReturn = PILLAR_RETURN.base * norm.base + PILLAR_RETURN.yields * norm.yields + PILLAR_RETURN.growth * norm.growth;
  const months = s.years * 12;
  const monthlyRate = Math.pow(1 + wReturn / 100, 1 / 12) - 1;
  const monthlyInflation = Math.pow(1 + s.inflation / 100, 1 / 12) - 1;
  let balance = capital;
  let realDeflator = 1;
  let contributed = capital;
  const points: { year: string; nominal: number }[] = [];
  for (let m = 1; m <= months; m++) {
    balance = balance * (1 + monthlyRate) + s.aporte;
    contributed += s.aporte;
    realDeflator *= 1 + monthlyInflation;
    if (m % 12 === 0) points.push({ year: `Ano ${m / 12}`, nominal: Math.round(balance) });
  }
  return { final: balance, real: balance / realDeflator, contributed, points };
}

const COLORS = [
  "hsl(var(--gold))",
  "hsl(var(--primary))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export function RetirementScenarios({ current, currentCapital, onLoad }: Props) {
  const session = useSession();
  const [list, setList] = useState<Scenario[]>([]);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = async () => {
    const { data } = await supabase
      .from("retirement_scenarios")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false });
    setList((data as Scenario[]) || []);
  };

  useEffect(() => { void load(); }, [session.user.id]);

  const save = async () => {
    if (!name.trim()) { toast.error("Dê um nome ao cenário"); return; }
    const { error } = await supabase.from("retirement_scenarios").insert({
      user_id: session.user.id,
      name: name.trim(),
      aporte: current.aporte,
      years: current.years,
      inflation: current.inflation,
      alloc_base: current.alloc.base,
      alloc_yields: current.alloc.yields,
      alloc_growth: current.alloc.growth,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Cenário salvo");
    setName("");
    void load();
  };

  const remove = async (id: string) => {
    await supabase.from("retirement_scenarios").delete().eq("id", id);
    setSelected((s) => { const n = new Set(s); n.delete(id); return n; });
    void load();
  };

  const toScenarioState = (s: Scenario): ScenarioState => ({
    aporte: Number(s.aporte),
    years: s.years,
    inflation: Number(s.inflation),
    alloc: { base: Number(s.alloc_base), yields: Number(s.alloc_yields), growth: Number(s.alloc_growth) },
  });

  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  const compareData = useMemo(() => {
    const chosen = list.filter((s) => selected.has(s.id));
    if (chosen.length === 0) return { rows: [] as Record<string, number | string>[], names: [] as string[] };
    const projections = chosen.map((s) => ({ name: s.name, ...project(toScenarioState(s), currentCapital) }));
    const maxLen = Math.max(...projections.map((p) => p.points.length));
    const rows: Record<string, number | string>[] = [];
    for (let i = 0; i < maxLen; i++) {
      const row: Record<string, number | string> = { year: projections[0].points[i]?.year ?? `Ano ${i + 1}` };
      projections.forEach((p) => { row[p.name] = p.points[i]?.nominal ?? null as unknown as number; });
      rows.push(row);
    }
    return { rows, names: projections.map((p) => p.name), summary: projections };
  }, [list, selected, currentCapital]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" /> Cenários salvos
          <Badge variant="outline" className="ml-2 text-[10px]">salve & compare</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Save form */}
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <div>
            <Label className="text-xs text-muted-foreground">Nome do cenário atual</Label>
            <Input
              placeholder="Ex.: Conservador 2k/mês 25 anos"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button onClick={save} className="w-full sm:w-auto"><Save className="h-4 w-4" /> Salvar</Button>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground">
          Snapshot dos parâmetros: aporte {formatBRL(current.aporte)} · {current.years} anos · inflação {current.inflation}% · {current.alloc.base}/{current.alloc.yields}/{current.alloc.growth}
        </p>

        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhum cenário ainda. Ajuste o simulador acima e salve para comparar.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <GitCompare className="h-3 w-3" /> Selecione 2+ para comparar
            </div>
            {list.map((s) => {
              const proj = project(toScenarioState(s), currentCapital);
              const isSel = selected.has(s.id);
              return (
                <div
                  key={s.id}
                  className={`rounded-md border p-3 cursor-pointer transition-colors ${isSel ? "border-primary bg-primary/5" : "hover:bg-muted/30"}`}
                  onClick={() => toggle(s.id)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <input type="checkbox" checked={isSel} onChange={() => toggle(s.id)} onClick={(e) => e.stopPropagation()} className="accent-primary" />
                      <span className="font-semibold truncate">{s.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); onLoad(toScenarioState(s)); toast.success("Cenário carregado no simulador"); }}>
                        <FolderOpen className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={(e) => { e.stopPropagation(); void remove(s.id); }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] mt-2">
                    <div><div className="text-muted-foreground">Aporte</div><div className="font-medium">{formatBRL(Number(s.aporte))}/mês</div></div>
                    <div><div className="text-muted-foreground">Horizonte</div><div className="font-medium">{s.years} anos</div></div>
                    <div><div className="text-muted-foreground">Inflação</div><div className="font-medium">{Number(s.inflation).toFixed(1)}%</div></div>
                    <div><div className="text-muted-foreground">Alocação</div><div className="font-medium">{Number(s.alloc_base)}/{Number(s.alloc_yields)}/{Number(s.alloc_growth)}</div></div>
                    <div><div className="text-muted-foreground">Final nominal</div><div className="font-semibold text-gold">{formatBRL(proj.final)}</div></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {compareData.names.length >= 2 && (
          <div className="rounded-md border border-primary/30 bg-primary/5 p-3 space-y-3">
            <div className="text-sm font-semibold flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-primary" /> Comparação ({compareData.names.length} cenários)
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={compareData.rows} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(v: number) => formatBRL(v)}
                    contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {compareData.names.map((n, i) => (
                    <Line key={n} type="monotone" dataKey={n} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            {compareData.summary && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-muted-foreground">
                    <tr className="border-b border-border/50">
                      <th className="text-left py-1.5">Cenário</th>
                      <th className="text-right py-1.5">Final nominal</th>
                      <th className="text-right py-1.5">Valor real</th>
                      <th className="text-right py-1.5">Aportado</th>
                      <th className="text-right py-1.5">Juros compostos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compareData.summary.map((p, i) => (
                      <tr key={p.name} className="border-b border-border/30 last:border-0">
                        <td className="py-1.5 font-semibold" style={{ color: COLORS[i % COLORS.length] }}>{p.name}</td>
                        <td className="py-1.5 text-right">{formatBRL(p.final)}</td>
                        <td className="py-1.5 text-right text-muted-foreground">{formatBRL(p.real)}</td>
                        <td className="py-1.5 text-right">{formatBRL(p.contributed)}</td>
                        <td className="py-1.5 text-right text-gain font-medium">{formatBRL(p.final - p.contributed)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
