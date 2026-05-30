import { useState, useCallback } from "react";
import { Person, Bill } from "@/lib/types";
import { loadPeople, savePeople, loadBills, saveBills } from "@/lib/storage";
import { PeopleManager } from "@/components/PeopleManager";
import { BillForm } from "@/components/BillForm";
import { BillHistory } from "@/components/BillHistory";
import { PersonSummary } from "@/components/PersonSummary";
import { ReceiptUpload } from "@/components/ReceiptUpload";
import { ReceiptGallery } from "@/components/ReceiptGallery";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Receipt, Users, CalendarDays, FileCheck } from "lucide-react";
import { useSession } from "@/hooks/useSession";

function generateId() { return crypto.randomUUID(); }

export default function SharedBills() {
  const session = useSession();
  const [people, setPeople] = useState<Person[]>(loadPeople);
  const [bills, setBills] = useState<Bill[]>(loadBills);
  const [receiptRefresh, setReceiptRefresh] = useState(0);

  const updatePeople = useCallback((fn: (p: Person[]) => Person[]) => {
    setPeople((prev) => { const next = fn(prev); savePeople(next); return next; });
  }, []);
  const updateBills = useCallback((fn: (b: Bill[]) => Bill[]) => {
    setBills((prev) => { const next = fn(prev); saveBills(next); return next; });
  }, []);

  const addPerson = useCallback((name: string): string => {
    const id = generateId();
    updatePeople((prev) => [...prev, { id, name }]);
    return id;
  }, [updatePeople]);
  const editPerson = useCallback((id: string, name: string) => {
    updatePeople((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
  }, [updatePeople]);
  const deletePerson = useCallback((id: string) => {
    updatePeople((prev) => prev.filter((p) => p.id !== id));
  }, [updatePeople]);
  const addBill = useCallback((name: string, amount: number, date: string, personIds: string[]) => {
    updateBills((prev) => [...prev, { id: generateId(), name, amount, date, personIds }]);
  }, [updateBills]);
  const deleteBill = useCallback((id: string) => {
    updateBills((prev) => prev.filter((b) => b.id !== id));
  }, [updateBills]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Receipt className="h-6 w-6 text-primary" />
          Contas Compartilhadas
        </h1>
        <p className="text-sm text-muted-foreground">Divida contas facilmente entre amigos ou família.</p>
      </div>

      <PersonSummary bills={bills} people={people} />

      <Tabs defaultValue="bills" className="w-full">
        <TabsList className="w-full">
          <TabsTrigger value="bills" className="flex-1 gap-1.5"><Receipt className="h-4 w-4" /> Contas</TabsTrigger>
          <TabsTrigger value="people" className="flex-1 gap-1.5"><Users className="h-4 w-4" /> Pessoas</TabsTrigger>
          <TabsTrigger value="history" className="flex-1 gap-1.5"><CalendarDays className="h-4 w-4" /> Histórico</TabsTrigger>
          <TabsTrigger value="receipts" className="flex-1 gap-1.5"><FileCheck className="h-4 w-4" /> Comprovantes</TabsTrigger>
        </TabsList>

        <TabsContent value="bills" className="mt-4">
          <BillForm people={people} onAddBill={addBill} onAddPerson={addPerson} />
        </TabsContent>
        <TabsContent value="people" className="mt-4">
          <PeopleManager people={people} onAdd={addPerson} onEdit={editPerson} onDelete={deletePerson} />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <BillHistory bills={bills} people={people} onDelete={deleteBill} />
        </TabsContent>
        <TabsContent value="receipts" className="mt-4 space-y-4">
          <ReceiptUpload bills={bills} people={people} onUploaded={() => setReceiptRefresh((n) => n + 1)} userId={session.user.id} />
          <ReceiptGallery refreshKey={receiptRefresh} userId={session.user.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
