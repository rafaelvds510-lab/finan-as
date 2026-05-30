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
import { Plus, Trash2, RefreshCw } from "lucide-react";
import { formatBRL, formatNumber } from "@/lib/format";
import { toast } from "sonner";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { AporteRebalance } from "@/components/AporteRebalance";
import { TargetAllocation } from "@/components/TargetAllocation";
import { TradeMapImport } from "@/components/TradeMapImport";

interface Inv {
  id: string;
  ticker: string;
  asset_type: "STOCK" | "FII" | "FIXED" | "CRYPTO" | "ETF";
  quantity: number;
  average_price: number;
}
interface Price { ticker: string; asset_type: string; price: number; updated_at: string; source?: string }

const TYPE_LABEL: Record<string, string> = { STOCK: "Ações", FII: "FIIs", FIXED: "Renda Fixa", CRYPTO: "Cripto", ETF: "ETF" };
const TYPE_COLOR: Record<string, string> = {
  STOCK: "hsl(var(--chart-1))",
  FII: "hsl(var(--chart-2))",
  FIXED: "hsl(var(--chart-3))",
  CRYPTO: "hsl(var(--chart-4))",
  ETF: "hsl(var(--chart-5))",
};

export default function Portfolio() {
  const session = useSession();
  const [list, setList] = useState<Inv[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [ticker, setTicker] = useState("");
  const [assetType, setAssetType] = useState<Inv["asset_type"]>("STOCK");
  const [quantity, setQuantity] = useState("");
  const [avg, setAvg] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const load = async () => {
    const [i, p] = await Promise.all([
      supabase.from("investments").select("*").eq("user_id", session.user.id).order("ticker"),
      supabase.from("asset_prices").select("*"),
    ]);
    setList((i.data as Inv[]) || []);
    setPrices((p.data as Price[]) || []);
  };

  useEffect(() => { void load(); }, [session.user.id]);

  const priceMap = useMemo(() => {
    const m = new Map<string, Price>();
    prices.forEach((p) => m.set(`${p.ticker}|${p.asset_type}`, p));
    return m;
  }, [prices]);

  const submit = async () => {
    const q = parseFloat(quantity); const a = parseFloat(avg);
    if (!ticker.trim() || isNaN(q) || q <= 0 || isNaN(a) || a < 0) {
      toast.error("Preencha ticker, quantidade e preço médio."); return;
    }
    
    if (editId) {
      const { error } = await supabase.from("investments").update({
        ticker: ticker.trim().toUpperCase(),
        asset_type: assetType, quantity: q, average_price: a,
      }).eq("id", editId);
      if (error) { toast.error(error.message); return; }
      toast.success("Ativo atualizado");
    } else {
      const { error } = await supabase.from("investments").insert({
        user_id: session.user.id,
        ticker: ticker.trim().toUpperCase(),
        asset_type: assetType, quantity: q, average_price: a,
      });
      if (error) { toast.error(error.message); return; }
      toast.success("Ativo adicionado");
    }
    
    setTicker(""); setQuantity(""); setAvg(""); setEditId(null);
    void load();
  };

  const cancelEdit = () => {
    setTicker(""); setQuantity(""); setAvg(""); setEditId(null);
  };

  const startEdit = (r: Inv) => {
    setEditId(r.id);
    setTicker(r.ticker);
    setAssetType(r.asset_type);
    setQuantity(String(r.quantity));
    setAvg(String(r.average_price));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    await supabase.from("investments").delete().eq("id", id);
    void load();
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      const { error } = await supabase.functions.invoke("update-prices");
      if (error) throw error;
      toast.success("Cotações atualizadas");
      await load();
    } catch (e: any) {
      toast.error("Falha ao atualizar: " + (e?.message || e));
    } finally {
      setRefreshing(false);
    }
  };

  const rows = list.map((a) => {
    const p = priceMap.get(`${a.ticker}|${a.asset_type}`);
    const current = p ? Number(p.price) : Number(a.average_price);
    const position = current * Number(a.quantity);
    const cost = Number(a.average_price) * Number(a.quantity);
    const pl = position - cost;
    const plPct = cost > 0 ? (pl / cost) * 100 : 0;
    return { ...a, current, position, cost, pl, plPct, hasQuote: !!p, source: p?.source ?? "" };
  });

  const totalPosition = rows.reduce((s, r) => s + r.position, 0);
  const totalCost = rows.reduce((s, r) => s + r.cost, 0);
  const totalPL = totalPosition - totalCost;

  const allocation = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((r) => map.set(r.asset_type, (map.get(r.asset_type) || 0) + r.position));
    return Array.from(map.entries()).map(([k, v]) => ({ name: TYPE_LABEL[k], value: v, key: k }));
  }, [rows]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Portfolio</h1>
          <p className="text-sm text-muted-foreground">Cotações via <strong>B3</strong> · <strong>Google Finance</strong> · Brapi · CoinGecko.</p>
        </div>
        <div className="flex items-center gap-3">
          <TradeMapImport onImportComplete={load} />
          <Button onClick={refresh} disabled={refreshing || list.length === 0} variant="outline">
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
            Atualizar cotações
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <MiniStat label="Posição" value={formatBRL(totalPosition)} />
        <MiniStat label="Custo" value={formatBRL(totalCost)} />
        <MiniStat label="Lucro/Prejuízo" value={formatBRL(totalPL)} className={totalPL >= 0 ? "text-gain" : "text-loss"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base flex items-center gap-2">
            {editId ? <RefreshCw className="h-4 w-4 text-primary" /> : <Plus className="h-4 w-4 text-primary" />} 
            {editId ? "Editar ativo" : "Novo ativo"}
          </CardTitle></CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-5">
              <div>
                <Label className="text-xs text-muted-foreground">Ticker</Label>
                <Input placeholder="PETR4" value={ticker} onChange={(e) => setTicker(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Tipo</Label>
                <Select value={assetType} onValueChange={(v) => setAssetType(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STOCK">Ação</SelectItem>
                    <SelectItem value="FII">FII</SelectItem>
                    <SelectItem value="ETF">ETF</SelectItem>
                    <SelectItem value="FIXED">Renda Fixa</SelectItem>
                    <SelectItem value="CRYPTO">Cripto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Quantidade</Label>
                <Input type="number" step="0.00000001" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Preço médio</Label>
                <Input type="number" step="0.01" min="0" value={avg} onChange={(e) => setAvg(e.target.value)} />
              </div>
              <div className="flex items-end gap-2">
                <Button onClick={submit} className="flex-1">{editId ? "Salvar" : "Adicionar"}</Button>
                {editId && <Button onClick={cancelEdit} variant="outline">Cancelar</Button>}
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground mt-3">
              Cripto: use IDs do CoinGecko (ex: <code>bitcoin</code>, <code>ethereum</code>). Ações/FII: ticker B3 (ex: <code>PETR4</code>, <code>BCFF11</code>).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Alocação</CardTitle></CardHeader>
          <CardContent className="h-[220px]">
            {allocation.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">Sem dados.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={allocation} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                    {allocation.map((a) => <Cell key={a.key} fill={TYPE_COLOR[a.key]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatBRL(v)} contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <AporteRebalance rows={rows.map((r) => ({ ticker: r.ticker, position: r.position, current: r.current }))} />

      <TargetAllocation rows={rows.map((r) => ({ ticker: r.ticker, position: r.position, current: r.current }))} />

      <Card>
        <CardHeader><CardTitle className="text-base">Carteira</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticker</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Qtd</TableHead>
                <TableHead className="text-right">Preço médio</TableHead>
                <TableHead className="text-right">Cotação</TableHead>
                <TableHead className="text-right">Posição</TableHead>
                <TableHead className="text-right">P/L</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-6">Nenhum ativo cadastrado.</TableCell></TableRow>
              ) : rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-semibold">{r.ticker}</TableCell>
                  <TableCell>
                    <Badge variant="outline" style={{ borderColor: TYPE_COLOR[r.asset_type], color: TYPE_COLOR[r.asset_type] }}>
                      {TYPE_LABEL[r.asset_type]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{formatNumber(Number(r.quantity), 8).replace(/0+$/, "").replace(/[.,]$/, "")}</TableCell>
                  <TableCell className="text-right">{formatBRL(Number(r.average_price))}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {formatBRL(r.current)}
                      {r.hasQuote ? (
                        <span className={`text-[9px] font-semibold px-1 py-0.5 rounded ${
                          r.source === "b3"
                            ? "bg-blue-500/10 text-blue-400"
                            : r.source === "coingecko"
                            ? "bg-orange-500/10 text-orange-400"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {r.source === "b3" ? "B3" : r.source === "coingecko" ? "CG" : "Brapi"}
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">(s/ cot.)</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium">{formatBRL(r.position)}</TableCell>
                  <TableCell className={`text-right ${r.pl >= 0 ? "text-gain" : "text-loss"}`}>
                    {formatBRL(r.pl)} <span className="text-xs">({r.plPct.toFixed(1)}%)</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(r)}>
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(r.id)}>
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
    <Card><CardContent className="p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-bold ${className || ""}`}>{value}</p>
    </CardContent></Card>
  );
}
