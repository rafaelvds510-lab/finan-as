import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Check, Clock } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Scheduled from "./Scheduled";
import { formatBRL, monthKey } from "@/lib/format";
import { toast } from "sonner";

interface Tx {
  id: string;
  type: "income" | "expense";
  category: string;
  description: string | null;
  amount: number;
  status: "paid" | "pending";
  date: string;
}

export default function Cashflow() {
  const session = useSession();
  const [list, setList] = useState<Tx[]>([]);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<"paid" | "pending">("pending");
  const [filterMonth, setFilterMonth] = useState<string>(monthKey(new Date()));

  const load = async () => {
    const { data } = await supabase
      .from("transactions")
      .select("*")
      .eq("user_id", session.user.id)
      .order("date", { ascending: false });
    setList((data as Tx[]) || []);
  };

  useEffect(() => { void load(); }, [session.user.id]);

  const months = useMemo(() => {
    const set = new Set<string>([monthKey(new Date())]);
    list.forEach((t) => set.add(monthKey(t.date)));
    return Array.from(set).sort().reverse();
  }, [list]);

  const filtered = useMemo(
    () => list.filter((t) => monthKey(t.date) === filterMonth),
    [list, filterMonth]
  );

  const totals = useMemo(() => {
    const income = filtered.filter((t) => t.type === "income" && t.status === "paid").reduce((a, t) => a + Number(t.amount), 0);
    const expense = filtered.filter((t) => t.type === "expense" && t.status === "paid").reduce((a, t) => a + Number(t.amount), 0);
    const pending = filtered.filter((t) => t.status === "pending").reduce((a, t) => a + Number(t.amount), 0);
    return { income, expense, balance: income - expense, pending };
  }, [filtered]);

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!category.trim() || isNaN(amt) || amt <= 0) {
      toast.error("Preencha categoria e valor."); return;
    }
    const { error } = await supabase.from("transactions").insert({
      user_id: session.user.id,
      type, category: category.trim(), description: description.trim() || null,
      amount: amt, status, date,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Lançamento adicionado");
    setCategory(""); setDescription(""); setAmount("");
    void load();
  };

  const togglePaid = async (t: Tx) => {
    const { error } = await supabase.from("transactions").update({ status: t.status === "paid" ? "pending" : "paid" }).eq("id", t.id);
    if (error) { toast.error(error.message); return; }
    void load();
  };

  const remove = async (id: string) => {
    await supabase.from("transactions").delete().eq("id", id);
    void load();
  };

  return (
    <Tabs defaultValue="cashflow" className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gestão Financeira</h1>
          <p className="text-sm text-muted-foreground">Lançamentos do mês e contas recorrentes.</p>
        </div>
        <TabsList>
          <TabsTrigger value="cashflow">Cashflow</TabsTrigger>
          <TabsTrigger value="scheduled">Recorrentes</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="cashflow" className="space-y-6 mt-0">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div className="hidden sm:block">
            <h2 className="text-xl font-bold tracking-tight">Cashflow</h2>
            <p className="text-sm text-muted-foreground">Entradas, saídas e contas a pagar.</p>
          </div>
          <Select value={filterMonth} onValueChange={setFilterMonth}>
            <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {months.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MiniStat label="Receitas" value={formatBRL(totals.income)} className="text-gain" />
        <MiniStat label="Despesas" value={formatBRL(totals.expense)} className="text-loss" />
        <MiniStat label="Saldo" value={formatBRL(totals.balance)} className={totals.balance >= 0 ? "text-gain" : "text-loss"} />
        <MiniStat label="Pendente" value={formatBRL(totals.pending)} className="text-warning" />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Plus className="h-4 w-4 text-primary" /> Novo lançamento</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-6">
            <div>
              <Label className="text-xs text-muted-foreground">Tipo</Label>
              <Select value={type} onValueChange={(v) => setType(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Despesa</SelectItem>
                  <SelectItem value="income">Receita</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs text-muted-foreground">Categoria</Label>
              <Input placeholder="Lazer, Contas..." value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs text-muted-foreground">Descrição</Label>
              <Input placeholder="Opcional" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Valor</Label>
              <Input type="number" step="0.01" min="0" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Data</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pendente</SelectItem>
                  <SelectItem value="paid">Pago</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-3 flex items-end">
              <Button onClick={submit} className="w-full">Adicionar</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Lançamentos do mês</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Nenhum lançamento neste mês.</TableCell></TableRow>
              ) : filtered.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="text-xs text-muted-foreground">{new Date(t.date).toLocaleDateString("pt-BR")}</TableCell>
                  <TableCell><span className="font-medium">{t.category}</span></TableCell>
                  <TableCell className="text-muted-foreground">{t.description || "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={t.status === "paid" ? "border-gain/40 text-gain" : "border-warning/40 text-warning"}>
                      {t.status === "paid" ? "Pago" : "Pendente"}
                    </Badge>
                  </TableCell>
                  <TableCell className={`text-right font-semibold ${t.type === "income" ? "text-gain" : "text-loss"}`}>
                    {t.type === "income" ? "+" : "−"} {formatBRL(Number(t.amount))}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => togglePaid(t)}>
                      {t.status === "paid" ? <Clock className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(t.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      </TabsContent>

      <TabsContent value="scheduled" className="mt-0">
        <Scheduled />
      </TabsContent>
    </Tabs>
  );
}

function MiniStat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className={`mt-1 text-xl font-bold ${className || ""}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
