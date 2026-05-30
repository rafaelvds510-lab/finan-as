import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Upload, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";

interface ParsedRow {
  ticker: string;
  quantity: number;
  average_price: number;
  asset_type: "STOCK" | "FII" | "FIXED" | "CRYPTO";
}

interface Props {
  onImportComplete: () => void;
}

export function TradeMapImport({ onImportComplete }: Props) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<ParsedRow[]>([]);
  const [loading, setLoading] = useState(false);

  const determineAssetType = (ticker: string): ParsedRow["asset_type"] => {
    // Simple heuristic
    if (ticker.endsWith("11") || ticker.endsWith("12") || ticker.endsWith("13")) {
      return "FII";
    }
    if (ticker.match(/^[A-Z]{4}\d+$/)) {
      return "STOCK";
    }
    // Default to stock if unknown
    return "STOCK";
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
      if (lines.length < 2) {
        toast.error("O arquivo CSV parece vazio ou sem dados.");
        return;
      }

      // Detect separator (; or ,)
      const separator = lines[0].includes(";") ? ";" : ",";
      const headers = lines[0].split(separator).map(h => h.trim().toLowerCase());
      
      const tickerIdx = headers.findIndex(h => h.includes("ativo") || h.includes("ticker") || h.includes("código"));
      const qtyIdx = headers.findIndex(h => h.includes("quantidade") || h.includes("qtd"));
      const priceIdx = headers.findIndex(h => h.includes("preço médio") || h.includes("custo médio") || h.includes("preço"));

      if (tickerIdx === -1 || qtyIdx === -1 || priceIdx === -1) {
        toast.error("Não foi possível identificar as colunas Ativo, Quantidade ou Preço Médio no CSV.");
        return;
      }

      const parsed: ParsedRow[] = [];
      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(separator).map(c => c.trim().replace(/^"|"$/g, ''));
        if (row.length <= Math.max(tickerIdx, qtyIdx, priceIdx)) continue;

        const ticker = row[tickerIdx].toUpperCase();
        if (!ticker) continue;

        // TradeMap sometimes uses Brazilian formatting for numbers (e.g., 1.000,50)
        let qtyStr = row[qtyIdx].replace(/\./g, "").replace(",", ".");
        let priceStr = row[priceIdx].replace(/\./g, "").replace(",", ".");

        const quantity = parseFloat(qtyStr);
        const average_price = parseFloat(priceStr);

        if (!isNaN(quantity) && !isNaN(average_price) && quantity > 0) {
          parsed.push({
            ticker,
            quantity,
            average_price,
            asset_type: determineAssetType(ticker)
          });
        }
      }

      if (parsed.length > 0) {
        setPreview(parsed);
      } else {
        toast.error("Nenhum dado válido encontrado nas linhas do CSV.");
      }
    };
    reader.readAsText(file);
  };

  const confirmImport = async () => {
    if (preview.length === 0) return;
    setLoading(true);

    try {
      // Import strategy: Insert new assets, skip existing (or we could update).
      // For simplicity, we insert/update. We'll fetch existing and update matching tickers.
      
      const { data: existing, error: fetchErr } = await supabase
        .from("investments")
        .select("id, ticker")
        .eq("user_id", session.user.id);
        
      if (fetchErr) throw fetchErr;

      const existingMap = new Map((existing || []).map(e => [e.ticker, e.id]));

      const upserts = preview.map(p => {
        const id = existingMap.get(p.ticker);
        return {
          ...(id ? { id } : {}), // include ID to update if it exists
          user_id: session.user.id,
          ticker: p.ticker,
          asset_type: p.asset_type,
          quantity: p.quantity,
          average_price: p.average_price
        };
      });

      const { error: upsertErr } = await supabase
        .from("investments")
        .upsert(upserts);

      if (upsertErr) throw upsertErr;

      toast.success(`${preview.length} ativos importados com sucesso!`);
      setOpen(false);
      setPreview([]);
      onImportComplete();
    } catch (e: any) {
      toast.error("Erro na importação: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <FileSpreadsheet className="h-4 w-4 mr-2" />
          Importar TradeMap
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar Carteira do TradeMap</DialogTitle>
          <DialogDescription>
            Exporte sua carteira do TradeMap em formato CSV e faça o upload abaixo para sincronizar.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="grid w-full max-w-sm items-center gap-1.5">
            <Label htmlFor="csv">Arquivo CSV</Label>
            <Input id="csv" type="file" accept=".csv" onChange={handleFileUpload} />
          </div>

          {preview.length > 0 && (
            <div className="border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticker</TableHead>
                    <TableHead className="text-right">Qtd</TableHead>
                    <TableHead className="text-right">Preço Médio</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.slice(0, 5).map((row, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-semibold">{row.ticker}</TableCell>
                      <TableCell className="text-right">{row.quantity}</TableCell>
                      <TableCell className="text-right">R$ {row.average_price.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  {preview.length > 5 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground text-xs py-2">
                        + {preview.length - 5} ativos ocultos...
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={confirmImport} disabled={preview.length === 0 || loading}>
              <Upload className={`h-4 w-4 mr-2 ${loading ? "animate-pulse" : ""}`} />
              Confirmar Importação
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
