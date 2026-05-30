import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2 } from "lucide-react";
import { formatBRL, monthKey } from "@/lib/format";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

interface Y {
  id: string; ticker: string; yield_type: "DIVIDEND"|"JCP"|"INTEREST"|"OTHER";
  amount: number; date: string;
}
const YT_LABEL: Record<string,string> = { DIVIDEND: "Dividendo", JCP: "JCP", INTEREST: "Juros", OTHER: "Outro" };

export default function Yields() {
  const session = useSession();
  const [list, setList] = useState<Y[]>([]);
  const [ticker, setTicker] = useState("");
  const [yt, setYt] = useState<Y["yield_type"]>("DIVIDEND");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const load = async () => {
    const { data } = await supabase.from("yields").select("*").eq("user_id", session.user.id).order("date", { ascending: false });
    setList((data as Y[]) || []);
  };
  useEffect(() => { void load(); }, [session.user.id]);

  const submit = async () => {
    const a = parseFloat(amount);
    if (!ticker.trim() || isNaN(a) || a <= 0) { toast.error("Preencha ticker e valor."); return; }
    const { error } = await supabase.from("yields").insert({
      user_id: session.user.id, ticker: ticker.trim().toUpperCase(), yield_type: yt, amount: a, date,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Provento adicionado");
    setTicker(""); setAmount("");
    void load();
  };
  const remove = async (id: string) => { await supabase.from("yields").delete().eq("id", id); void load(); };

  const now = new Date();
  const thisMonth = monthKey(now);
  const thisYear = String(now.getFullYear());
  const monthTotal = list.filter((y) => monthKey(y.date) === thisMonth).reduce((s, y) => s + Number(y.amount), 0);
  const yearTotal = list.filter((y) => y.date.startsWith(thisYear)).reduce((s, y) => s + Number(y.amount), 0);

  const byMonth = useMemo(() => {
    const map = new Map<string, number>();
    list.forEach((y) => map.set(monthKey(y.date), (map.get(monthKey(y.date)) || 0) + Number(y.amount)));
    return Array.from(map.entries()).sort(([a],[b]) => a.localeCompare(b)).slice(-12).map(([month, total]) => ({ month, total }));
  }, [list]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Yields</h1>
        <p className="text-sm text-muted-foreground">Dividendos, JCP e juros recebidos.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Mini label="Mês atual" value={formatBRL(monthTotal)} />
        <Mini label="Ano atual" value={formatBRL(yearTotal)} />
        <Mini label="Total registrado" value={formatBRL(list.reduce((s, y) => s + Number(y.amount), 0))} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Plus className="h-4 w-4 text-primary" /> Novo provento</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-5">
            <div>
              <Label className="text-xs text-muted-foreground">Ticker</Label>
              <Input value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="BCFF11" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Tipo</Label>
              <Select value={yt} onValueChange={(v) => setYt(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="DIVIDEND">Dividendo</SelectItem>
                  <SelectItem value="JCP">JCP</SelectItem>
                  <SelectItem value="INTEREST">Juros</SelectItem>
                  <SelectItem value="OTHER">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Valor</Label>
              <Input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Data</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex items-end"><Button onClick={submit} className="w-full">Adicionar</Button></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Proventos por mês</CardTitle></CardHeader>
        <CardContent className="h-[260px]">
          {byMonth.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-16">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }} formatter={(v: number) => formatBRL(v)} />
                <Bar dataKey="total" fill="hsl(var(--gold))" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Histórico</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead><TableHead>Ticker</TableHead><TableHead>Tipo</TableHead>
                <TableHead className="text-right">Valor</TableHead><TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Nenhum provento.</TableCell></TableRow>
              ) : list.map((y) => (
                <TableRow key={y.id}>
                  <TableCell className="text-xs text-muted-foreground">{new Date(y.date).toLocaleDateString("pt-BR")}</TableCell>
                  <TableCell className="font-semibold">{y.ticker}</TableCell>
                  <TableCell className="text-muted-foreground">{YT_LABEL[y.yield_type]}</TableCell>
                  <TableCell className="text-right text-gold font-semibold">{formatBRL(Number(y.amount))}</TableCell>
                  <TableCell className="text-right">
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(y.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <Card><CardContent className="p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold text-gold">{value}</p>
    </CardContent></Card>
  );
}
