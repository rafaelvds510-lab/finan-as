// update-prices — cotações via API oficial B3 (primário) + Brapi (fallback) + CoinGecko (crypto)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Busca cotação de um ticker via API pública da B3
async function fetchB3Price(ticker: string): Promise<number | null> {
  try {
    // API pública B3 — mesma usada pelo site investidor.b3.com.br
    const url = `https://cotacao.b3.com.br/mds/api/v1/instrumentQuotation/${ticker.toUpperCase()}`;
    const res = await fetch(url, {
      headers: {
        "Accept": "application/json",
        "Origin": "https://www.investidor.b3.com.br",
        "Referer": "https://www.investidor.b3.com.br/",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    // Estrutura: { Trad: [{ SctyQtn: { curPric: number } }] }
    const price = data?.Trad?.[0]?.SctyQtn?.curPric;
    if (typeof price === "number" && price > 0) return price;
    // Estrutura alternativa
    const price2 = data?.SctyQtn?.curPric;
    if (typeof price2 === "number" && price2 > 0) return price2;
    return null;
  } catch {
    return null;
  }
}


// Busca cotação via Google Finance
async function fetchGoogleFinance(ticker: string): Promise<number | null> {
  try {
    const url = `https://www.google.com/finance/quote/${ticker}:BVMF`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });
    if (!res.ok) return null;
    const text = await res.text();
    // Exemplo do html do Google Finance: <div class="YMlKec fxKbKc">R$15.20</div>
    const match = text.match(/class="YMlKec fxKbKc"[^>]*>(?:R\$)?\s*([0-9.,]+)<\/div>/);
    if (match && match[1]) {
      const priceStr = match[1].replace(/\./g, "").replace(",", ".");
      const price = parseFloat(priceStr);
      if (!isNaN(price) && price > 0) return price;
    }
    return null;
  } catch (e) {
    return null;
  }
}

// Busca lote de tickers via Brapi (fallback)
async function fetchBrapiPrices(
  tickers: string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (tickers.length === 0) return map;
  try {
    const url = `https://brapi.dev/api/quote/${tickers.join(",")}`;
    const r = await fetch(url);
    if (!r.ok) return map;
    const j = await r.json();
    const results = (j.results || []) as Array<{
      symbol: string;
      regularMarketPrice: number;
    }>;
    for (const item of results) {
      if (typeof item.regularMarketPrice === "number") {
        map.set(item.symbol.toUpperCase(), item.regularMarketPrice);
      }
    }
  } catch (e) {
    console.error("Brapi error:", e);
  }
  return map;
}

// Busca preços de crypto via CoinGecko (BRL)
async function fetchCryptoPrices(
  ids: string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (ids.length === 0) return map;
  try {
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=brl`;
    const r = await fetch(url);
    if (!r.ok) return map;
    const j = (await r.json()) as Record<string, { brl: number }>;
    for (const id of ids) {
      const px = j[id]?.brl;
      if (typeof px === "number") map.set(id.toLowerCase(), px);
    }
  } catch (e) {
    console.error("CoinGecko error:", e);
  }
  return map;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing auth" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey =
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
      Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Valida JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);

    // Cliente admin para leitura/escrita privilegiada
    const admin = createClient(supabaseUrl, serviceKey);

    const { data: assets, error: assetsErr } = await admin
      .from("investments")
      .select("ticker, asset_type")
      .eq("user_id", userData.user.id);

    if (assetsErr) return json({ error: assetsErr.message }, 500);
    if (!assets || assets.length === 0) {
      return json({ updated: 0, message: "Nenhum ativo para atualizar." });
    }

    const stocksFiis = unique(
      assets
        .filter((a) => a.asset_type === "STOCK" || a.asset_type === "FII" || a.asset_type === "ETF")
        .map((a) => a.ticker.toUpperCase()),
    );
    const cryptos = unique(
      assets
        .filter((a) => a.asset_type === "CRYPTO")
        .map((a) => a.ticker.toLowerCase()),
    );

    const upserts: Array<{
      ticker: string;
      asset_type: string;
      price: number;
      currency: string;
      updated_at: string;
      source: string;
    }> = [];

    // ── Ações & FIIs ────────────────────────────────────────────
    if (stocksFiis.length > 0) {
      // 1ª tentativa: API oficial B3 (paralela por ticker)
      const b3Results = await Promise.all(
        stocksFiis.map(async (ticker) => ({
          ticker,
          price: await fetchB3Price(ticker),
        })),
      );

      const notFoundInB3: string[] = [];
      for (const { ticker, price } of b3Results) {
        if (price !== null) {
          const originalAsset = assets.find(a => a.ticker.toUpperCase() === ticker);
          upserts.push({
            ticker,
            asset_type: originalAsset?.asset_type ?? "STOCK",
            price,
            currency: "BRL",
            updated_at: new Date().toISOString(),
            source: "b3",
          });
        } else {
          notFoundInB3.push(ticker);
        }
      }

      // 2ª tentativa: Google Finance como fallback para os não encontrados na B3
      const notFoundInGoogle: string[] = [];
      if (notFoundInB3.length > 0) {
        console.log(`Google Finance fallback para: ${notFoundInB3.join(", ")}`);
        const googleResults = await Promise.all(
          notFoundInB3.map(async (ticker) => ({
            ticker,
            price: await fetchGoogleFinance(ticker),
          }))
        );

        for (const { ticker, price } of googleResults) {
          if (price !== null) {
            const originalAsset = assets.find(a => a.ticker.toUpperCase() === ticker);
            upserts.push({
              ticker,
              asset_type: originalAsset ? originalAsset.asset_type : (isFII ? "FII" : "STOCK"),
              price,
              currency: "BRL",
              updated_at: new Date().toISOString(),
              source: "google_finance",
            });
          } else {
            notFoundInGoogle.push(ticker);
          }
        }
      }

      // 3ª tentativa: Brapi como último fallback
      if (notFoundInGoogle.length > 0) {
        console.log(`Brapi fallback para: ${notFoundInGoogle.join(", ")}`);
        const brapiMap = await fetchBrapiPrices(notFoundInGoogle);
        for (const ticker of notFoundInGoogle) {
          const price = brapiMap.get(ticker);
          if (price !== undefined) {
            const originalAsset = assets.find(a => a.ticker.toUpperCase() === ticker);
            upserts.push({
              ticker,
              asset_type: originalAsset ? originalAsset.asset_type : (isFII ? "FII" : "STOCK"),
              price,
              currency: "BRL",
              updated_at: new Date().toISOString(),
              source: "brapi",
            });
          } else {
            console.warn(`Sem cotação para ${ticker} em nenhuma fonte.`);
          }
        }
      }
    }

    // ── Cripto ──────────────────────────────────────────────────
    if (cryptos.length > 0) {
      const cryptoMap = await fetchCryptoPrices(cryptos);
      for (const id of cryptos) {
        const price = cryptoMap.get(id);
        if (price !== undefined) {
          upserts.push({
            ticker: id,
            asset_type: "CRYPTO",
            price,
            currency: "BRL",
            updated_at: new Date().toISOString(),
            source: "coingecko",
          });
        }
      }
    }

    if (upserts.length === 0) {
      return json({ updated: 0, message: "Nenhuma cotação obtida." });
    }

    // Upsert com chave composta ticker+asset_type
    const { error: upErr } = await admin
      .from("asset_prices")
      .upsert(upserts, { onConflict: "ticker,asset_type" });
    if (upErr) return json({ error: upErr.message }, 500);

    const sources = upserts.reduce(
      (acc, u) => {
        acc[u.source] = (acc[u.source] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    return json({ updated: upserts.length, sources });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});

function unique<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
