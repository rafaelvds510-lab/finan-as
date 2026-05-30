import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { formatBRL } from "@/lib/format";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles, Shield, Coins, Rocket, Target } from "lucide-react";
import { RetirementRecommendation } from "@/components/RetirementRecommendation";
import { RetirementScenarios } from "@/components/RetirementScenarios";

interface Inv {
  id: string;
  ticker: string;
  asset_type: "STOCK" | "FII" | "FIXED" | "CRYPTO";
  quantity: number;
  average_price: number;
}
interface Price { ticker: string; asset_type: string; price: number }
interface Yield { amount: number; date: string }

// Annual nominal returns (CAGR) per pillar — conservative defaults
const PILLAR_DEFAULTS = {
  base: { label: "Base de Resiliência", icon: Shield, return: 9, dy: 2, color: "hsl(var(--chart-2))" },
  yields: { label: "Máquina de Renda Passiva", icon: Coins, return: 11, dy: 9, color: "hsl(var(--gold))" },
  growth: { label: "Turbo de Crescimento", icon: Rocket, return: 14, dy: 1, color: "hsl(var(--primary))" },
};

type PillarKey = keyof typeof PILLAR_DEFAULTS;

export default function Retirement() {
  const session = useSession();
  const [invs, setInvs] = useState<Inv[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [yields12, setYields12] = useState<number>(0);

  // User inputs
  const [aporte, setAporte] = useState(2000);
  const [years, setYears] = useState(20);
  const [inflation, setInflation] = useState(4); // % a.a. for real value
  const [alloc, setAlloc] = useState({ base: 40, yields: 40, growth: 20 });

  useEffect(() => {
    (async () => {
      const since = new Date();
      since.setMonth(since.getMonth() - 12);
      const [i, p, y] = await Promise.all([
        supabase.from("investments").select("*").eq("user_id", session.user.id),
        supabase.from("asset_prices").select("*"),
        supabase.from("yields").select("amount, date").eq("user_id", session.user.id).gte("date", since.toISOString().slice(0, 10)),
      ]);
      setInvs((i.data as Inv[]) || []);
      setPrices((p.data as Price[]) || []);
      const sum = ((y.data as Yield[]) || []).reduce((s, r) => s + Number(r.amount), 0);
      setYields12(sum);
    })();
  }, [session.user.id]);

  // Current net worth from investments using cached prices
  const currentCapital = useMemo(() => {
    const map = new Map(prices.map((p) => [`${p.ticker}|${p.asset_type}`, Number(p.price)]));
    return invs.reduce((s, a) => {
      const px = map.get(`${a.ticker}|${a.asset_type}`) ?? Number(a.average_price);
      return s + px * Number(a.quantity);
    }, 0);
  }, [invs, prices]);

  // Normalize allocation sliders to 100
  const totalAlloc = alloc.base + alloc.yields + alloc.growth;
  const normAlloc = {
    base: totalAlloc > 0 ? alloc.base / totalAlloc : 0,
    yields: totalAlloc > 0 ? alloc.yields / totalAlloc : 0,
    growth: totalAlloc > 0 ? alloc.growth / totalAlloc : 0,
  };

  // Weighted nominal return + weighted DY
  const wReturn = (PILLAR_DEFAULTS.base.return * normAlloc.base
    + PILLAR_DEFAULTS.yields.return * normAlloc.yields
    + PILLAR_DEFAULTS.growth.return * normAlloc.growth);
  const wDY = (PILLAR_DEFAULTS.base.dy * normAlloc.base
    + PILLAR_DEFAULTS.yields.dy * normAlloc.yields
    + PILLAR_DEFAULTS.growth.dy * normAlloc.growth);

  // Monthly compound projection (reinvesting dividends inside `wReturn`)
  const projection = useMemo(() => {
    const months = years * 12;
    const monthlyRate = Math.pow(1 + wReturn / 100, 1 / 12) - 1;
    const monthlyInflation = Math.pow(1 + inflation / 100, 1 / 12) - 1;
    const data: { month: number; year: string; nominal: number; real: number; aportado: number }[] = [];
    let balance = currentCapital;
    let realDeflator = 1;
    let aportado = currentCapital;
    for (let m = 1; m <= months; m++) {
      balance = balance * (1 + monthlyRate) + aporte;
      aportado += aporte;
      realDeflator *= 1 + monthlyInflation;
      if (m % 12 === 0) {
        data.push({
          month: m,
          year: `Ano ${m / 12}`,
          nominal: Math.round(balance),
          real: Math.round(balance / realDeflator),
          aportado: Math.round(aportado),
        });
      }
    }
    return data;
  }, [currentCapital, aporte, years, wReturn, inflation]);

  const final = projection[projection.length - 1];
  const monthlyIncomeAtEnd = final ? (final.nominal * (wDY / 100)) / 12 : 0;
  const realMonthlyIncome = final ? (final.real * (wDY / 100)) / 12 : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-gold" /> Plano de Aposentadoria
        </h1>
        <p className="text-sm text-muted-foreground">
          Simulador de juros compostos integrado à sua carteira. Reinveste dividendos automaticamente.
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Mini label="Capital atual" value={formatBRL(currentCapital)} hint="Posição em investments" />
        <Mini label="Yields 12m" value={formatBRL(yields12)} hint="Histórico recente" />
        <Mini label="Retorno nominal" value={`${wReturn.toFixed(1)}% a.a.`} hint="Ponderado por pilar" />
        <Mini label="DY ponderado" value={`${wDY.toFixed(1)}% a.a.`} hint="Renda passiva projetada" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Inputs */}
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Target className="h-4 w-4 text-primary" /> Parâmetros</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground">Aporte mensal (R$)</Label>
              <Input type="number" min={0} step={100} value={aporte} onChange={(e) => setAporte(Math.max(0, Number(e.target.value) || 0))} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Horizonte (anos)</Label>
              <Input type="number" min={1} max={60} value={years} onChange={(e) => setYears(Math.max(1, Math.min(60, Number(e.target.value) || 1)))} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Inflação esperada (% a.a.)</Label>
              <Input type="number" min={0} step={0.5} value={inflation} onChange={(e) => setInflation(Math.max(0, Number(e.target.value) || 0))} />
            </div>

            <div className="pt-2 border-t border-border space-y-3">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Alocação por pilar</p>
              {(Object.keys(PILLAR_DEFAULTS) as PillarKey[]).map((k) => {
                const cfg = PILLAR_DEFAULTS[k];
                const Icon = cfg.icon;
                const pct = totalAlloc > 0 ? Math.round((alloc[k] / totalAlloc) * 100) : 0;
                return (
                  <div key={k}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="flex items-center gap-1.5"><Icon className="h-3 w-3" style={{ color: cfg.color }} /> {cfg.label}</span>
                      <Badge variant="outline" style={{ borderColor: cfg.color, color: cfg.color }}>{pct}%</Badge>
                    </div>
                    <Slider
                      value={[alloc[k]]}
                      min={0}
                      max={100}
                      step={5}
                      onValueChange={(v) => setAlloc({ ...alloc, [k]: v[0] })}
                    />
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Retorno {cfg.return}% • DY {cfg.dy}%
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Projeção patrimonial</CardTitle>
          </CardHeader>
          <CardContent className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="gNom" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--gold))" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="hsl(var(--gold))" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(v: number) => formatBRL(v)}
                  contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area name="Patrimônio nominal" type="monotone" dataKey="nominal" stroke="hsl(var(--gold))" fill="url(#gNom)" strokeWidth={2} />
                <Area name="Valor real (hoje)" type="monotone" dataKey="real" stroke="hsl(var(--primary))" fill="url(#gReal)" strokeWidth={2} />
                <Area name="Total aportado" type="monotone" dataKey="aportado" stroke="hsl(var(--muted-foreground))" fill="none" strokeWidth={1.5} strokeDasharray="4 4" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Outcome */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-gold/40 bg-gold-soft">
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-gold">Patrimônio em {years} anos</p>
            <p className="mt-1 text-2xl font-bold text-gold">{formatBRL(final?.nominal || 0)}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Valor real (hoje): {formatBRL(final?.real || 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Renda passiva mensal</p>
            <p className="mt-1 text-2xl font-bold text-gain">{formatBRL(monthlyIncomeAtEnd)}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Em valor real: {formatBRL(realMonthlyIncome)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Total aportado</p>
            <p className="mt-1 text-2xl font-bold">{formatBRL(final?.aportado || 0)}</p>
            <p className="text-[11px] text-muted-foreground mt-1">
              Juros compostos: {formatBRL((final?.nominal || 0) - (final?.aportado || 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      <RetirementRecommendation invs={invs} prices={prices} alloc={alloc} aporte={aporte} />

      <RetirementScenarios
        current={{ aporte, years, inflation, alloc }}
        currentCapital={currentCapital}
        onLoad={(s) => {
          setAporte(s.aporte);
          setYears(s.years);
          setInflation(s.inflation);
          setAlloc(s.alloc);
        }}
      />

      <p className="text-[11px] text-muted-foreground">
        Premissas: retornos nominais ponderados pelos pilares (Base {PILLAR_DEFAULTS.base.return}%, Yields {PILLAR_DEFAULTS.yields.return}%, Crescimento {PILLAR_DEFAULTS.growth.return}%). Dividendos reinvestidos integralmente. Capital inicial = posição atual em <code>investments</code>.
      </p>
    </div>
  );
}

function Mini({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card><CardContent className="p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      {hint && <p className="text-[10px] text-muted-foreground mt-1">{hint}</p>}
    </CardContent></Card>
  );
}
