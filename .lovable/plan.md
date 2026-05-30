
# Reformulação: The Command Center

Transformar o app atual em um dashboard financeiro pessoal completo, mantendo a funcionalidade de Contas Compartilhadas como um módulo dentro da nova estrutura.

## 1. Nova identidade visual

- **Tema dark mode profissional** como padrão (sobrescrever o tema atual claro).
- Paleta: fundo grafite/azul-escuro, acentos em ciano/verde para ganhos, vermelho para perdas, dourado para destaques de patrimônio.
- Tipografia limpa, cards com bordas sutis e sombras discretas.
- Layout com **sidebar lateral** (Shadcn Sidebar) navegável e colapsável.

## 2. Estrutura de navegação (sidebar)

```
The Command Center
├── Dashboard          (visão geral / home)
├── Cashflow           (transações: entradas e saídas)
├── Portfolio          (investimentos)
├── Yields             (rendimentos / dividendos)
├── Analytics          (gráficos consolidados)
└── Contas Compartilhadas  (módulo atual preservado)
    ├── Contas
    ├── Pessoas
    ├── Histórico
    └── Comprovantes
```

Header fixo com botão de sair e indicador do usuário logado.

## 3. Banco de dados (novas tabelas)

Criadas via migração, todas com RLS por `user_id` (mesmo padrão dos `receipts`):

**`transactions`** — fluxo de caixa
- `id`, `user_id`, `type` ('income' | 'expense'), `category`, `description`, `amount`, `status` ('paid' | 'pending'), `date`, `created_at`

**`investments`** — ativos da carteira
- `id`, `user_id`, `ticker`, `asset_type` ('STOCK' | 'FII' | 'FIXED' | 'CRYPTO'), `quantity`, `average_price`, `created_at`, `updated_at`

**`yields`** — proventos recebidos
- `id`, `user_id`, `investment_id` (FK opcional), `ticker`, `yield_type` ('DIVIDEND' | 'JCP' | 'INTEREST'), `amount`, `date`, `created_at`

**`asset_prices`** (cache) — cotações puxadas das APIs
- `ticker`, `asset_type`, `price`, `currency`, `updated_at`

Políticas RLS: cada usuário só vê/edita seus próprios registros.

## 4. Páginas e componentes

### Dashboard (home)
- Cards: **Net Worth** (caixa + investimentos), **Saldo do mês**, **A pagar hoje/semana**, **Variação diária da carteira**.
- Mini-gráfico de evolução patrimonial (últimos 30 dias).
- Lista compacta das próximas contas a vencer.

### Cashflow
- Tabela CRUD de transações com filtros por mês, tipo e status.
- Botão "Marcar como pago" rápido.
- Totalizadores: receita, despesa, saldo, pendente.

### Portfolio
- Tabela CRUD de ativos (ticker, tipo, qtd, preço médio, preço atual via API, posição, P/L).
- Botão "Atualizar cotações" que chama edge function.
- Gráfico de pizza: alocação por `asset_type`.

### Yields
- Lista de proventos com filtro por mês/ticker.
- Cards: total recebido no mês, no ano, yield-on-cost médio.
- Gráfico de barras: proventos por mês.

### Analytics
- Pizza de alocação da carteira.
- Barras: income vs expense por mês.
- Área: evolução patrimonial ao longo do tempo.

### Contas Compartilhadas (preservado)
- Reagrupar `BillForm`, `PeopleManager`, `BillHistory`, `PersonSummary`, `ReceiptUpload`, `ReceiptGallery` em sub-rotas dentro do módulo.

## 5. Integração de cotações (edge function)

Nova edge function **`update-prices`**:
- Lê todos os ativos do usuário autenticado.
- Para `STOCK`/`FII`: consulta **Brapi** (`https://brapi.dev/api/quote/{tickers}`) — API pública gratuita, sem chave necessária para uso básico.
- Para `CRYPTO`: consulta **CoinGecko** (`https://api.coingecko.com/api/v3/simple/price`) — pública, sem chave.
- Para `FIXED`: mantém o preço médio (sem cotação).
- Faz upsert na tabela `asset_prices`.
- CORS habilitado, valida JWT em código.

Botão "Atualizar cotações" na tela Portfolio invoca a função e recarrega.

## 6. Roteamento

Migrar de tabs únicas para `react-router-dom` com rotas reais:
- `/` → Dashboard
- `/cashflow`, `/portfolio`, `/yields`, `/analytics`
- `/shared` → Contas Compartilhadas (com tabs internas)
- `/auth` → Login (preservado)

Layout principal `AppLayout` com `SidebarProvider` envolvendo `<Outlet />`.

## 7. Detalhes técnicos

- **Tema**: ajustar `src/index.css` e `tailwind.config.ts` para dark mode como padrão, novas variáveis HSL para a paleta financeira.
- **Gráficos**: usar `recharts` (já presente via shadcn/chart).
- **Estado**: TanStack Query para queries de transactions/investments/yields (cache + refetch).
- **Formulários**: `react-hook-form` + `zod` para validação.
- **Migração de dados**: Contas Compartilhadas continua em localStorage (sem mudança); tudo novo já vai direto pro backend.

## 8. Arquivos principais a criar/editar

Criar:
- `src/layouts/AppLayout.tsx`
- `src/components/AppSidebar.tsx`
- `src/pages/Dashboard.tsx`, `Cashflow.tsx`, `Portfolio.tsx`, `Yields.tsx`, `Analytics.tsx`
- `src/pages/SharedBills.tsx` (wrapper do módulo atual)
- `src/components/cashflow/*`, `src/components/portfolio/*`, `src/components/yields/*`
- `supabase/functions/update-prices/index.ts`
- Nova migração SQL (transactions, investments, yields, asset_prices + RLS)

Editar:
- `src/App.tsx` (rotas + layout)
- `src/index.css`, `tailwind.config.ts` (tema dark)
- `src/pages/Index.tsx` → renomear/reaproveitar como `SharedBills`

## 9. Memória de projeto

Atualizar `mem://index.md` para refletir a nova identidade ("The Command Center — dashboard financeiro pessoal dark mode; Contas Compartilhadas como módulo secundário").

## Entrega em fases

1. Fundação: tema dark, sidebar, roteamento, layout, mover Contas Compartilhadas para `/shared`.
2. Cashflow + tabela `transactions` + Dashboard com cards básicos.
3. Portfolio + tabela `investments` + edge function de cotações + gráfico de alocação.
4. Yields + Analytics consolidados.
