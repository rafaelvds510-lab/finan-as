import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatBRL, monthKey } from "@/lib/format";
import {
  ArrowDownRight,
  ArrowUpRight,
  Wallet,
  TrendingUp,
  AlertTriangle,
  Users,
  Bell,
  PieChart as PieIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from "recharts";
import { loadBills, loadPeople } from "@/lib/storage";
import type { Bill, Person } from "@/lib/types";

interface Tx {
  id: string;
  type: string;
  amount: number;
  status: string;
  date: string;
  description: string | null;
  category: string;
}
interface Inv {
  id: string;
  ticker: string;
  asset_type: string;
  quantity: number;
  average_price: number;
}
interface Price {
  ticker: string;
  asset_type: string;
  price: number;
}
interface Yield {
  id: string;
  ticker: string;
  amount: number;
  date: string;
}

export default function Dashboard() {
  const session = useSession();
  const [tx, setTx] = useState<Tx[]>([]);
  const [inv, setInv] = useState<Inv[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [yields, setYields] = useState<Yield[]>([]);
  const [sharedBills] = useState<Bill[]>(loadBills);
  const [sharedPeople] = useState<Person[]>(loadPeople);

  useEffect(() => {
    void (async () => {
      const [t, i, p, y] = await Promise.all([
        supabase.from("transactions").select("*").eq("user_id", session.user.id),
        supabase.from("investments").select("*").eq("user_id", session.user.id),
        supabase.from("asset_prices").select("ticker,asset_type,price"),
        supabase.from("yields").select("id,ticker,amount,date").eq("user_id", session.user.id),
      ]);
      setTx(t.data || []);
      setInv(i.data || []);
      setPrices(p.data || []);
      setYields(y.data || []);
    })();
  }, [session.user.id]);

  const priceMap = useMemo(() => {
    const m = new Map<string, number>();
    prices.forEach((p) => m.set(`${p.ticker}|${p.asset_type}`, Number(p.price)));
    return m;
  }, [prices]);

  // Caixa disponível (recebido - pago)
  const cash = useMemo(
    () =>
      tx
        .filter((t) => t.status === "paid")
        .reduce(
          (acc, t) => acc + (t.type === "income" ? Number(t.amount) : -Number(t.amount)),
          0,
        ),
    [tx],
  );

  // Carteira a valor de mercado e custo
  const portfolioValue = useMemo(
    () =>
      inv.reduce((acc, a) => {
        const px = priceMap.get(`${a.ticker}|${a.asset_type}`) ?? Number(a.average_price);
        return acc + px * Number(a.quantity);
      }, 0),
    [inv, priceMap],
  );
  const portfolioCost = useMemo(
    () => inv.reduce((a, i) => a + Number(i.quantity) * Number(i.average_price), 0),
    [inv],
  );

  const netWorth = cash + portfolioValue;

  // Rentabilidade do mês: variação não realizada da carteira + proventos do mês + saldo do mês
  const monthStart = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const monthCashflow = useMemo(
    () =>
      tx
        .filter((t) => new Date(t.date) >= monthStart && t.status === "paid")
        .reduce(
          (a, t) => a + (t.type === "income" ? Number(t.amount) : -Number(t.amount)),
          0,
        ),
    [tx, monthStart],
  );
  const monthYields = useMemo(
    () =>
      yields
        .filter((y) => new Date(y.date) >= monthStart)
        .reduce((a, y) => a + Number(y.amount), 0),
    [yields, monthStart],
  );
  const portfolioPL = portfolioValue - portfolioCost;
  const monthReturn = monthCashflow + monthYields + portfolioPL;
  const monthReturnPct = netWorth > 0 ? (monthReturn / netWorth) * 100 : 0;

  // Alertas
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const overdue = useMemo(
    () =>
      tx
        .filter(
          (t) =>
            t.status === "pending" &&
            t.type === "expense" &&
            new Date(t.date) < today,
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [tx, today],
  );
  const upcoming = useMemo(() => {
    const in7 = new Date(today);
    in7.setDate(in7.getDate() + 7);
    return tx
      .filter(
        (t) =>
          t.status === "pending" &&
          t.type === "expense" &&
          new Date(t.date) >= today &&
          new Date(t.date) <= in7,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [tx, today]);

  const alerts = [...overdue, ...upcoming].slice(0, 6);

  // Contas compartilhadas — total devido por pessoa no mês
  const currentMonthKey = monthKey(new Date());
  const sharedPerPerson = useMemo(() => {
    const monthBills = sharedBills.filter((b) => b.date.startsWith(currentMonthKey));
    const map = new Map<string, number>();
    sharedPeople.forEach((p) => map.set(p.id, 0));
    monthBills.forEach((b) => {
      if (!b.personIds.length) return;
      const share = b.amount / b.personIds.length;
      b.personIds.forEach((id) => map.set(id, (map.get(id) || 0) + share));
    });
    return sharedPeople
      .map((p) => ({ name: p.name, total: map.get(p.id) || 0 }))
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [sharedBills, sharedPeople, currentMonthKey]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Visão consolidada de patrimônio, saldo, rentabilidade e alertas.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Patrimônio total"
          value={formatBRL(netWorth)}
          hint={`Caixa ${formatBRL(cash)} · Carteira ${formatBRL(portfolioValue)}`}
          icon={<Wallet className="h-4 w-4" />}
          accent="gold"
        />
        <KpiCard
          label="Saldo disponível"
          value={formatBRL(cash)}
          hint="Receitas − despesas pagas"
          icon={cash >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
          accent={cash >= 0 ? "gain" : "loss"}
        />
        <KpiCard
          label="Rentabilidade do mês"
          value={formatBRL(monthReturn)}
          hint={`${monthReturnPct >= 0 ? "+" : ""}${monthReturnPct.toFixed(2)}% · Proventos ${formatBRL(monthYields)}`}
          icon={<TrendingUp className="h-4 w-4" />}
          accent={monthReturn >= 0 ? "gain" : "loss"}
        />
        <KpiCard
          label="Alertas"
          value={String(overdue.length + upcoming.length)}
          hint={`${overdue.length} vencidas · ${upcoming.length} em 7 dias`}
          icon={<Bell className="h-4 w-4" />}
          accent={overdue.length > 0 ? "loss" : upcoming.length > 0 ? "warn" : "primary"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <PieIcon className="h-4 w-4 text-primary" /> Composição da rentabilidade do mês
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: "Cashflow", value: monthCashflow },
                  { name: "Proventos", value: monthYields },
                  { name: "Variação carteira", value: portfolioPL },
                  { name: "Total", value: monthReturn },
                ]}
                margin={{ top: 8, right: 8, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickFormatter={(v) => formatBRL(Number(v))}
                  width={100}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.3)" }}
                  contentStyle={{
                    background: "hsl(var(--background))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number) => formatBRL(Number(v))}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {[monthCashflow, monthYields, portfolioPL, monthReturn].map((v, i) => (
                    <Cell
                      key={i}
                      fill={
                        i === 3
                          ? "hsl(var(--gold))"
                          : v >= 0
                            ? "hsl(var(--gain))"
                            : "hsl(var(--loss))"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" /> Alertas e contas a pagar
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                Nenhum alerta no momento. 🎉
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {alerts.map((t) => {
                  const due = new Date(t.date);
                  const isOverdue = due < today;
                  return (
                    <li key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{t.description || t.category}</p>
                        <p className="text-xs text-muted-foreground">
                          {due.toLocaleDateString("pt-BR")} · {t.category}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isOverdue && (
                          <Badge variant="destructive" className="text-[10px]">vencida</Badge>
                        )}
                        <span className="text-loss font-semibold">{formatBRL(Number(t.amount))}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" /> Compartilhadas (mês)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {sharedPerPerson.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                Sem contas neste mês.
              </p>
            ) : (
              <ul className="space-y-2">
                {sharedPerPerson.map((p) => (
                  <li key={p.name} className="flex items-center justify-between text-sm">
                    <span className="font-medium">{p.name}</span>
                    <span className="font-semibold">{formatBRL(p.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  accent: "gold" | "gain" | "loss" | "primary" | "warn";
}) {
  const accentClass = {
    gold: "bg-gold-soft text-gold",
    gain: "bg-gain-soft text-gain",
    loss: "bg-loss-soft text-loss",
    primary: "bg-primary/15 text-primary",
    warn: "bg-warning/15 text-warning",
  }[accent];
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
          <span className={`flex h-7 w-7 items-center justify-center rounded-md ${accentClass}`}>
            {icon}
          </span>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground truncate">{hint}</p>}
      </CardContent>
    </Card>
  );
}
