import { useMemo } from "react";
import { Bill, Person } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign } from "lucide-react";

interface Props {
  bills: Bill[];
  people: Person[];
}

export function PersonSummary({ bills, people }: Props) {
  const totals = useMemo(() => {
    const map = new Map<string, number>();
    people.forEach((p) => map.set(p.id, 0));
    bills.forEach((b) => {
      const share = b.amount / b.personIds.length;
      b.personIds.forEach((id) => {
        map.set(id, (map.get(id) || 0) + share);
      });
    });
    return people
      .map((p) => ({ name: p.name, total: map.get(p.id) || 0 }))
      .sort((a, b) => b.total - a.total);
  }, [bills, people]);

  const grandTotal = totals.reduce((s, t) => s + t.total, 0);

  if (people.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <DollarSign className="h-5 w-5 text-primary" />
          Resumo por Pessoa
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {totals.map((t) => (
            <li key={t.name} className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2">
              <span className="text-sm font-medium">{t.name}</span>
              <span className="text-sm font-semibold text-primary">R$ {t.total.toFixed(2)}</span>
            </li>
          ))}
        </ul>
        {grandTotal > 0 && (
          <div className="flex items-center justify-between mt-3 pt-3 border-t font-semibold">
            <span>Total</span>
            <span className="text-primary">R$ {grandTotal.toFixed(2)}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
