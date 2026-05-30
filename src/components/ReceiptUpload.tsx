import { useState } from "react";
import { Bill, Person } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Upload, FileImage } from "lucide-react";
import { toast } from "sonner";

interface Props {
  bills: Bill[];
  people: Person[];
  onUploaded: () => void;
  userId: string;
}

export function ReceiptUpload({ bills, people, onUploaded, userId }: Props) {
  const [selectedBillId, setSelectedBillId] = useState("");
  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const selectedBill = bills.find((b) => b.id === selectedBillId);

  const handleUpload = async () => {
    if (!file || !selectedBillId || !selectedPersonId || !selectedBill) return;

    const person = people.find((p) => p.id === selectedPersonId);
    if (!person) return;

    setUploading(true);
    try {
      const month = selectedBill.date.slice(0, 7);
      const ext = file.name.split(".").pop();
      const filePath = `${userId}/${month}/${selectedBillId}/${selectedPersonId}_${Date.now()}.${ext}`;

      const { error: storageError } = await supabase.storage
        .from("receipts")
        .upload(filePath, file);

      if (storageError) throw storageError;

      const { error: dbError } = await supabase.from("receipts").insert({
        bill_id: selectedBillId,
        bill_name: selectedBill.name,
        person_name: person.name,
        month,
        file_name: file.name,
        file_path: filePath,
        file_type: file.type,
        file_size: file.size,
        user_id: userId,
      });

      if (dbError) throw dbError;

      toast.success("Comprovante enviado!");
      setFile(null);
      setSelectedBillId("");
      setSelectedPersonId("");
      onUploaded();
    } catch (err: any) {
      toast.error("Erro ao enviar: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  // People who are part of the selected bill
  const billPeople = selectedBill
    ? people.filter((p) => selectedBill.personIds.includes(p.id))
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Upload className="h-5 w-5 text-primary" />
          Enviar Comprovante
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label className="text-xs text-muted-foreground">Conta</Label>
          <Select value={selectedBillId} onValueChange={(v) => { setSelectedBillId(v); setSelectedPersonId(""); }}>
            <SelectTrigger><SelectValue placeholder="Selecione a conta" /></SelectTrigger>
            <SelectContent>
              {bills.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name} — R$ {b.amount.toFixed(2)} ({b.date})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedBill && (
          <div>
            <Label className="text-xs text-muted-foreground">Quem pagou</Label>
            <Select value={selectedPersonId} onValueChange={setSelectedPersonId}>
              <SelectTrigger><SelectValue placeholder="Selecione quem pagou" /></SelectTrigger>
              <SelectContent>
                {billPeople.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div>
          <Label className="text-xs text-muted-foreground">Arquivo</Label>
          <label className="flex items-center justify-center gap-2 rounded-md border-2 border-dashed p-6 cursor-pointer hover:bg-accent/50 transition-colors">
            <FileImage className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {file ? file.name : "Clique para selecionar"}
            </span>
            <input
              type="file"
              className="hidden"
              accept="image/*,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        <Button
          onClick={handleUpload}
          disabled={!file || !selectedBillId || !selectedPersonId || uploading}
          className="w-full"
        >
          {uploading ? "Enviando..." : "Enviar Comprovante"}
        </Button>
      </CardContent>
    </Card>
  );
}
