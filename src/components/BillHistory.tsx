import { useMemo, useState } from "react";
import { Bill, Person } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarDays, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  bills: Bill[];
  people: Person[];
  onDelete: (id: string) => void;
}

export function BillHistory({ bills, people, onDelete }: Props) {
  const months = useMemo(() => {
    const set = new Set<string>();
    bills.forEach((b) => set.add(b.date.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [bills]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => months[0] || "");

  const filtered = useMemo(
    () => bills.filter((b) => b.date.startsWith(selectedMonth)).sort((a, b) => b.date.localeCompare(a.date)),
    [bills, selectedMonth]
  );

  const personMap = useMemo(() => {
    const m = new Map<string, string>();
    people.forEach((p) => m.set(p.id, p.name));
    return m;
  }, [people]);

  const formatMonth = (m: string) => {
    const d = parseISO(m + "-01");
    return format(d, "MMMM yyyy", { locale: ptBR }).replace(/^\w/, (c) => c.toUpperCase());
  };

  if (bills.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarDays className="h-5 w-5 text-primary" />
            Histórico
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">Nenhuma conta registrada.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-lg">
          <CalendarDays className="h-5 w-5 text-primary" />
          Histórico
        </CardTitle>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {months.map((m) => (
              <SelectItem key={m} value={m}>{formatMonth(m)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {filtered.map((bill) => (
            <li key={bill.id} className="rounded-md border p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium">{bill.name}</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-primary">
                    R$ {bill.amount.toFixed(2)}
                  </span>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => onDelete(bill.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{format(parseISO(bill.date), "dd/MM/yyyy")}</span>
                <span>
                  {bill.personIds.map((id) => personMap.get(id) || "?").join(", ")} — R$ {(bill.amount / bill.personIds.length).toFixed(2)} cada
                </span>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
