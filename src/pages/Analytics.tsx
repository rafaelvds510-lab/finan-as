import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBRL, monthKey } from "@/lib/format";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

const TYPE_LABEL: Record<string, string> = { STOCK: "Ações", FII: "FIIs", FIXED: "Renda Fixa", CRYPTO: "Cripto" };
const TYPE_COLOR: Record<string, string> = {
  STOCK: "hsl(var(--chart-1))", FII: "hsl(var(--chart-2))", FIXED: "hsl(var(--chart-3))", CRYPTO: "hsl(var(--chart-4))",
};

export default function Analytics() {
  const session = useSession();
  const [tx, setTx] = useState<any[]>([]);
  const [inv, setInv] = useState<any[]>([]);
  const [prices, setPrices] = useState<any[]>([]);

  useEffect(() => {
    void (async () => {
      const [t, i, p] = await Promise.all([
        supabase.from("transactions").select("*").eq("user_id", session.user.id),
        supabase.from("investments").select("*").eq("user_id", session.user.id),
        supabase.from("asset_prices").select("*"),
      ]);
      setTx(t.data || []); setInv(i.data || []); setPrices(p.data || []);
    })();
  }, [session.user.id]);

  const priceMap = useMemo(() => {
    const m = new Map<string, number>();
    prices.forEach((p: any) => m.set(`${p.ticker}|${p.asset_type}`, Number(p.price)));
    return m;
  }, [prices]);

  const allocation = useMemo(() => {
    const map = new Map<string, number>();
    inv.forEach((a: any) => {
      const px = priceMap.get(`${a.ticker}|${a.asset_type}`) ?? Number(a.average_price);
      map.set(a.asset_type, (map.get(a.asset_type) || 0) + px * Number(a.quantity));
    });
    return Array.from(map.entries()).map(([k, v]) => ({ name: TYPE_LABEL[k], value: v, key: k }));
  }, [inv, priceMap]);

  const monthly = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    tx.forEach((t: any) => {
      const k = monthKey(t.date);
      if (!map.has(k)) map.set(k, { month: k, income: 0, expense: 0 });
      const e = map.get(k)!;
      if (t.type === "income") e.income += Number(t.amount);
      else e.expense += Number(t.amount);
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
  }, [tx]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground">Visão consolidada do seu desempenho.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Alocação da carteira</CardTitle></CardHeader>
          <CardContent className="h-[300px]">
            {allocation.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-20">Sem dados de carteira.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={allocation} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={3}>
                    {allocation.map((a) => <Cell key={a.key} fill={TYPE_COLOR[a.key]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatBRL(v)} contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Receitas vs Despesas (12 meses)</CardTitle></CardHeader>
          <CardContent className="h-[300px]">
            {monthly.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-20">Sem lançamentos.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }} formatter={(v: number) => formatBRL(v)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="income" name="Receitas" fill="hsl(var(--success))" radius={[4,4,0,0]} />
                  <Bar dataKey="expense" name="Despesas" fill="hsl(var(--loss))" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
