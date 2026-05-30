import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { FileCheck, Trash2, ExternalLink } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

interface Receipt {
  id: string;
  bill_id: string;
  bill_name: string;
  person_name: string;
  month: string;
  file_name: string;
  file_path: string;
  file_type: string | null;
  created_at: string;
}

interface Props {
  refreshKey: number;
  userId: string;
}

export function ReceiptGallery({ refreshKey, userId }: Props) {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>("");

  useEffect(() => {
    loadReceipts();
  }, [refreshKey]);

  const loadReceipts = async () => {
    const { data } = await supabase
      .from("receipts")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) {
      setReceipts(data);
      if (!selectedMonth && data.length > 0) {
        setSelectedMonth(data[0].month);
      }
    }
  };

  const months = useMemo(() => {
    const set = new Set<string>();
    receipts.forEach((r) => set.add(r.month));
    return Array.from(set).sort().reverse();
  }, [receipts]);

  const filtered = useMemo(
    () => receipts.filter((r) => r.month === selectedMonth),
    [receipts, selectedMonth]
  );

  // Group by bill, then by person
  const grouped = useMemo(() => {
    const map = new Map<string, { billName: string; items: Map<string, Receipt[]> }>();
    filtered.forEach((r) => {
      if (!map.has(r.bill_id)) {
        map.set(r.bill_id, { billName: r.bill_name, items: new Map() });
      }
      const bill = map.get(r.bill_id)!;
      if (!bill.items.has(r.person_name)) {
        bill.items.set(r.person_name, []);
      }
      bill.items.get(r.person_name)!.push(r);
    });
    return map;
  }, [filtered]);

  const formatMonth = (m: string) => {
    const d = parseISO(m + "-01");
    return format(d, "MMMM yyyy", { locale: ptBR }).replace(/^\w/, (c) => c.toUpperCase());
  };

  const getSignedUrl = async (path: string) => {
    const { data } = await supabase.storage.from("receipts").createSignedUrl(path, 3600);
    return data?.signedUrl || "";
  };

  const handleDelete = async (receipt: Receipt) => {
    await supabase.storage.from("receipts").remove([receipt.file_path]);
    await supabase.from("receipts").delete().eq("id", receipt.id);
    toast.success("Comprovante excluído");
    loadReceipts();
  };

  if (receipts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileCheck className="h-5 w-5 text-primary" />
            Comprovantes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">Nenhum comprovante enviado.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileCheck className="h-5 w-5 text-primary" />
          Comprovantes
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
      <CardContent className="space-y-4">
        {Array.from(grouped.entries()).map(([billId, { billName, items }]) => (
          <div key={billId} className="space-y-2">
            <h3 className="font-semibold text-sm border-b pb-1">{billName}</h3>
            {Array.from(items.entries()).map(([personName, recs]) => (
              <div key={personName} className="ml-3 space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Pago por: {personName}</p>
                {recs.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2">
                    <span className="text-sm truncate max-w-[200px]">{r.file_name}</span>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={async () => {
                        const url = await getSignedUrl(r.file_path);
                        if (url) window.open(url, "_blank");
                      }}>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDelete(r)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
