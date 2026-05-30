import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Power, Calculator } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { toast } from "sonner";
import { VariableBillCard } from "@/components/VariableBillCard";
import { dueDateForMonth, projectMonthExpense, type ScheduledRule, type OccurrenceLite } from "@/lib/scheduling";

type Frequency = "monthly" | "weekly" | "yearly" | "once";
type FlowType = "income" | "expense";

interface ScheduledPayment extends ScheduledRule {
  description: string;
  category: string;
  is_estimated: boolean;
  auto_post: boolean;
  notes: string | null;
}

interface Occurrence extends OccurrenceLite {
  id: string;
}

const FREQ_LABEL: Record<Frequency, string> = {
  monthly: "Mensal",
  weekly: "Semanal",
  yearly: "Anual",
  once: "Única",
};

export default function Scheduled() {
  const session = useSession();
  const [list, setList] = useState<ScheduledPayment[]>([]);
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [flowType, setFlowType] = useState<FlowType>("expense");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [dueDay, setDueDay] = useState("10");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [isEstimated, setIsEstimated] = useState(false);
  const [isVariable, setIsVariable] = useState(false);
  const [autoPost, setAutoPost] = useState(false);

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;

  const load = async () => {
    const [{ data: rules, error: e1 }, { data: occ, error: e2 }] = await Promise.all([
      supabase.from("scheduled_payments").select("*").eq("user_id", session.user.id)
        .order("active", { ascending: false }).order("description"),
      supabase.from("scheduled_occurrences").select("*").eq("user_id", session.user.id)
        .gte("due_date", `${monthKey}-01`).lte("due_date", `${monthKey}-31`),
    ]);
    if (e1) { toast.error(e1.message); return; }
    if (e2) { toast.error(e2.message); return; }
    setList((rules as ScheduledPayment[]) || []);
    setOccurrences((occ as Occurrence[]) || []);
  };

  useEffect(() => { void load(); }, [session.user.id]);

  const totals = useMemo(() => {
    const active = list.filter((p) => p.active && p.frequency === "monthly");
    const income = active.filter((p) => p.flow_type === "income").reduce((a, p) => a + Number(p.amount), 0);
    const proj = projectMonthExpense(list, occurrences, year, month);
    return { income, expense: proj.total, balance: income - proj.total, proj };
  }, [list, occurrences, year, month]);

  const variableRules = useMemo(
    () => list.filter((p) => p.active && p.is_variable && p.flow_type === "expense" && p.frequency === "monthly"),
    [list],
  );

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!description.trim() || !category.trim() || isNaN(amt) || amt <= 0) {
      toast.error("Preencha descrição, categoria e valor.");
      return;
    }
    const dd = frequency === "monthly" || frequency === "yearly" ? parseInt(dueDay) : null;
    if ((frequency === "monthly" || frequency === "yearly") && (isNaN(dd as number) || (dd as number) < 1 || (dd as number) > 31)) {
      toast.error("Dia de vencimento entre 1 e 31."); return;
    }
    const { error } = await supabase.from("scheduled_payments").insert({
      user_id: session.user.id,
      description: description.trim(),
      category: category.trim(),
      flow_type: flowType,
      amount: amt,
      frequency,
      due_day: dd,
      start_date: startDate,
      end_date: endDate || null,
      is_estimated: isEstimated,
      is_variable: isVariable,
      auto_post: autoPost,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Conta recorrente cadastrada");
    setDescription(""); setCategory(""); setAmount(""); setEndDate("");
    setIsEstimated(false); setIsVariable(false); setAutoPost(false);
    void load();
  };

  const toggleActive = async (p: ScheduledPayment) => {
    const { error } = await supabase.from("scheduled_payments").update({ active: !p.active }).eq("id", p.id);
    if (error) { toast.error(error.message); return; }
    void load();
  };

  const remove = async (id: string) => {
    if (!confirm("Excluir esta conta recorrente? Todas as ocorrências também serão removidas.")) return;
    const { error } = await supabase.from("scheduled_payments").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Removida");
    void load();
  };

  /** Save the actual amount for a given variable rule for the current month — affects only this occurrence. */
  const saveActualForRule = async (rule: ScheduledPayment, actual: number) => {
    const due = dueDateForMonth(rule, year, month);
    const existing = occurrences.find((o) => o.scheduled_payment_id === rule.id && o.due_date.startsWith(monthKey));
    if (existing) {
      const { error } = await supabase
        .from("scheduled_occurrences")
        .update({ actual_amount: actual, is_overridden: true })
        .eq("id", existing.id);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("scheduled_occurrences").insert({
        user_id: session.user.id,
        scheduled_payment_id: rule.id,
        due_date: due,
        expected_amount: Number(rule.amount),
        actual_amount: actual,
        is_overridden: true,
        status: "pending",
      });
      if (error) { toast.error(error.message); return; }
    }
    toast.success("Valor do mês atualizado");
    void load();
  };

  const markPaid = async (rule: ScheduledPayment) => {
    const existing = occurrences.find((o) => o.scheduled_payment_id === rule.id && o.due_date.startsWith(monthKey));
    const amount = Number(existing?.actual_amount ?? rule.amount);
    const today = new Date().toISOString().slice(0, 10);

    // Create real transaction
    const { data: tx, error: txErr } = await supabase.from("transactions").insert({
      user_id: session.user.id,
      type: rule.flow_type === "income" ? "income" : "expense",
      category: rule.category,
      description: rule.description,
      amount,
      date: today,
      status: "confirmed",
    }).select("id").single();
    if (txErr) { toast.error(txErr.message); return; }

    if (existing) {
      await supabase.from("scheduled_occurrences").update({
        status: "paid", paid_amount: amount, paid_date: today, transaction_id: tx!.id,
      }).eq("id", existing.id);
    } else {
      await supabase.from("scheduled_occurrences").insert({
        user_id: session.user.id, scheduled_payment_id: rule.id,
        due_date: dueDateForMonth(rule, year, month),
        expected_amount: Number(rule.amount), actual_amount: amount,
        status: "paid", paid_amount: amount, paid_date: today, transaction_id: tx!.id,
      });
    }
    toast.success("Lançado no Cash Flow");
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Contas Recorrentes</h1>
        <p className="text-sm text-muted-foreground">
          Cadastre regras de recorrência (assinaturas, contas fixas, salários). Para contas com valor variável (água, luz, cartão),
          marque <strong>Variável</strong> e atualize o valor real quando o boleto chegar.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MiniStat label="Receitas mensais" value={formatBRL(totals.income)} className="text-gain" />
        <MiniStat label="Despesas projetadas" value={formatBRL(totals.expense)} className="text-loss" />
        <MiniStat label="Variável estimado" value={formatBRL(totals.proj.estimated)} className="text-warning" />
        <MiniStat
          label="Saldo recorrente"
          value={formatBRL(totals.balance)}
          className={totals.balance >= 0 ? "text-gain" : "text-loss"}
        />
      </div>

      {variableRules.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Calculator className="h-4 w-4 text-warning" /> Contas variáveis deste mês
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2">
              {variableRules.map((r) => {
                const occ = occurrences.find((o) => o.scheduled_payment_id === r.id && o.due_date.startsWith(monthKey));
                return (
                  <VariableBillCard
                    key={r.id}
                    description={r.description}
                    category={r.category}
                    expected={Number(r.amount)}
                    actual={occ?.actual_amount != null ? Number(occ.actual_amount) : null}
                    dueDate={occ?.due_date ?? dueDateForMonth(r, year, month)}
                    status={occ?.status ?? "pending"}
                    onSave={(v) => saveActualForRule(r, v)}
                    onMarkPaid={() => markPaid(r)}
                  />
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" /> Nova conta recorrente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-6">
            <div className="sm:col-span-2">
              <Label className="text-xs text-muted-foreground">Descrição</Label>
              <Input placeholder="Ex.: Aluguel, Conta de Luz" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs text-muted-foreground">Categoria</Label>
              <Input placeholder="Moradia, Utilidades..." value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Tipo</Label>
              <Select value={flowType} onValueChange={(v) => setFlowType(v as FlowType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Despesa</SelectItem>
                  <SelectItem value="income">Receita</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">{isVariable ? "Valor médio" : "Valor"}</Label>
              <Input type="number" step="0.01" min="0" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>

            <div>
              <Label className="text-xs text-muted-foreground">Frequência</Label>
              <Select value={frequency} onValueChange={(v) => setFrequency(v as Frequency)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Mensal</SelectItem>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="yearly">Anual</SelectItem>
                  <SelectItem value="once">Única</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Dia venc.</Label>
              <Input
                type="number" min="1" max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                disabled={frequency === "weekly" || frequency === "once"}
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Início</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Fim (opcional)</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>

            <div className="sm:col-span-3 flex flex-wrap items-center gap-6 pt-2">
              <div className="flex items-center gap-2">
                <Switch checked={isVariable} onCheckedChange={setIsVariable} id="variable" />
                <Label htmlFor="variable" className="text-xs">Valor variável (água/luz/cartão)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={isEstimated} onCheckedChange={setIsEstimated} id="estimated" />
                <Label htmlFor="estimated" className="text-xs">Valor estimado</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={autoPost} onCheckedChange={setAutoPost} id="autopost" />
                <Label htmlFor="autopost" className="text-xs">Lançar automaticamente</Label>
              </div>
            </div>
            <div className="sm:col-span-3 flex items-end">
              <Button onClick={submit} className="w-full">Adicionar</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Regras cadastradas</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descrição</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Frequência</TableHead>
                <TableHead>Venc.</TableHead>
                <TableHead>Flags</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-6">
                    Nenhuma conta recorrente cadastrada.
                  </TableCell>
                </TableRow>
              ) : list.map((p) => (
                <TableRow key={p.id} className={p.active ? "" : "opacity-50"}>
                  <TableCell className="font-medium">{p.description}</TableCell>
                  <TableCell className="text-muted-foreground">{p.category}</TableCell>
                  <TableCell>{FREQ_LABEL[p.frequency]}</TableCell>
                  <TableCell>{p.due_day ?? "—"}</TableCell>
                  <TableCell className="space-x-1">
                    {p.is_variable && <Badge variant="outline" className="border-warning/40 text-warning">Variável</Badge>}
                    {p.is_estimated && <Badge variant="outline" className="border-warning/40 text-warning">Estimado</Badge>}
                    {p.auto_post && <Badge variant="outline" className="border-primary/40 text-primary">Auto</Badge>}
                    {!p.active && <Badge variant="outline">Inativo</Badge>}
                  </TableCell>
                  <TableCell className={`text-right font-semibold ${p.flow_type === "income" ? "text-gain" : "text-loss"}`}>
                    {p.flow_type === "income" ? "+" : "−"} {formatBRL(Number(p.amount))}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => toggleActive(p)} title={p.active ? "Desativar" : "Ativar"}>
                      <Power className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(p.id)}>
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
