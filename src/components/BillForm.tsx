import { useState } from "react";
import { Person } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Receipt, UserPlus } from "lucide-react";

interface Props {
  people: Person[];
  onAddBill: (name: string, amount: number, date: string, personIds: string[]) => void;
  onAddPerson: (name: string) => string; // returns new person id
}

export function BillForm({ people, onAddBill, onAddPerson }: Props) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newPersonName, setNewPersonName] = useState("");

  const togglePerson = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddNewPerson = () => {
    const trimmed = newPersonName.trim();
    if (!trimmed) return;
    const id = onAddPerson(trimmed);
    setSelectedIds((prev) => [...prev, id]);
    setNewPersonName("");
  };

  const handleSubmit = () => {
    const trimmedName = name.trim();
    const numAmount = parseFloat(amount);
    if (!trimmedName || isNaN(numAmount) || numAmount <= 0 || selectedIds.length === 0) return;
    onAddBill(trimmedName, numAmount, date, selectedIds);
    setName("");
    setAmount("");
    setSelectedIds([]);
  };

  const perPerson = selectedIds.length > 0 && parseFloat(amount) > 0
    ? (parseFloat(amount) / selectedIds.length).toFixed(2)
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Receipt className="h-5 w-5 text-primary" />
          Nova Conta
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="bill-name" className="text-xs text-muted-foreground">Nome</Label>
            <Input id="bill-name" placeholder="Ex: Luz" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="bill-amount" className="text-xs text-muted-foreground">Valor (R$)</Label>
            <Input id="bill-amount" type="number" step="0.01" min="0" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="bill-date" className="text-xs text-muted-foreground">Data</Label>
            <Input id="bill-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        <div>
          <Label className="text-xs text-muted-foreground mb-2 block">Dividir entre</Label>
          {people.length === 0 ? (
            <p className="text-sm text-muted-foreground">Adicione pessoas primeiro ou crie uma abaixo.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {people.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 rounded-md border px-3 py-2 cursor-pointer hover:bg-accent transition-colors text-sm"
                >
                  <Checkbox
                    checked={selectedIds.includes(p.id)}
                    onCheckedChange={() => togglePerson(p.id)}
                  />
                  {p.name}
                </label>
              ))}
            </div>
          )}

          <div className="flex gap-2 mt-3">
            <Input
              placeholder="Adicionar pessoa nova"
              value={newPersonName}
              onChange={(e) => setNewPersonName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddNewPerson()}
              className="text-sm"
            />
            <Button variant="outline" size="icon" className="shrink-0" onClick={handleAddNewPerson}>
              <UserPlus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {perPerson && (
          <p className="text-sm font-medium text-primary">
            R$ {perPerson} por pessoa ({selectedIds.length} {selectedIds.length === 1 ? "pessoa" : "pessoas"})
          </p>
        )}

        <Button onClick={handleSubmit} className="w-full">
          Adicionar Conta
        </Button>
      </CardContent>
    </Card>
  );
}
