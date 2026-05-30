import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calculator, Check } from "lucide-react";
import { formatBRL } from "@/lib/format";

interface Props {
  description: string;
  category: string;
  expected: number;
  actual: number | null;
  dueDate: string;
  status: string;
  onSave: (actualAmount: number) => Promise<void> | void;
  onMarkPaid?: () => Promise<void> | void;
}

export function VariableBillCard({ description, category, expected, actual, dueDate, status, onSave, onMarkPaid }: Props) {
  const [value, setValue] = useState<string>(actual != null ? String(actual) : "");
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const overdue = status === "pending" && dueDate < today;
  const dueToday = status === "pending" && dueDate === today;

  const handleSave = async () => {
    const v = parseFloat(value);
    if (isNaN(v) || v < 0) return;
    setSaving(true);
    try { await onSave(v); } finally { setSaving(false); }
  };

  return (
    <Card className="border-warning/30">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-warning" />
              <p className="font-semibold">{description}</p>
            </div>
            <p className="text-xs text-muted-foreground">{category} · vence {new Date(dueDate + "T00:00").toLocaleDateString("pt-BR")}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge variant="outline" className="border-warning/40 text-warning">Variável</Badge>
            {overdue && <Badge className="bg-loss text-white">Atrasado</Badge>}
            {dueToday && <Badge className="bg-gold text-foreground">Hoje</Badge>}
            {status === "paid" && <Badge className="bg-gain text-white">Pago</Badge>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Estimado</p>
            <p className="font-medium">{formatBRL(expected)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Valor real</p>
            <p className={`font-semibold ${actual != null ? "text-foreground" : "text-muted-foreground"}`}>
              {actual != null ? formatBRL(actual) : "—"}
            </p>
          </div>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground">Definir valor do mês</label>
            <Input
              type="number" step="0.01" min="0" placeholder="0,00"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <Button onClick={handleSave} disabled={saving} size="sm">Salvar</Button>
          {onMarkPaid && status !== "paid" && (
            <Button onClick={onMarkPaid} variant="outline" size="sm" className="text-gain border-gain/40">
              <Check className="h-3.5 w-3.5" /> Pago
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
