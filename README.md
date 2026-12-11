# CekDulu — cek dulu, baru beli

**A plain-language pre-swap check for Indonesian Solana users.**
Paste a Solana token mint and an amount in Rupiah. CekDulu reads CoinGecko,
GeckoTerminal (CoinGecko's on-chain API) and the Solana blockchain itself, then
gives **one clear verdict in human language** — with every point of the score
shown, in Indonesian first and English one tap away.

No wallet connection. No signature. No sign-up. No jargon dashboard.

Built for the **Superteam × CoinGecko Long Tail hackathon, Consumer Apps track**
(started during the hackathon window, December 2026). AI coding tools were used,
as the hackathon explicitly encourages.

![CekDulu home, mobile](screenshots/01-home-mobile.png)

## The problem

Indonesia has one of the largest retail crypto populations in the world, and a
lot of that activity happens on Solana memecoins shared through Telegram,
WhatsApp and X. The information needed to avoid the classic traps already
exists — it is just scattered across an English price site, a DEX explorer and
a block explorer, denominated in dollars, and written for traders:

- **Fakes look real.** Name and logo are trivial to copy; the mint address is not.
- **Can buy ≠ can sell.** A token with $3,000 of DEX liquidity will happily take
  your Rp5.000.000 and give back far less.
- **Authorities still alive.** If mint or freeze authority was never revoked,
  somebody can still print supply or freeze wallets.
- **Dollar thinking.** A first-time buyer in Surabaya thinks in Rupiah, not in
  "$0.00000186".

CekDulu compresses those four checks into one screen a beginner can act on.

## What it does

1. Paste a mint address (or tap SOL / USDC / BONK), enter a Rupiah amount
   (`500.000`, `Rp1.000.000`, chips for 100 rb – 25 jt).
2. Get a verdict — *Relatif aman / Hati-hati / Risiko tinggi / Data belum cukup* —
   a 0–100 risk score, and **how many tokens your Rupiah actually buys**.
3. See **why**: every signal as a plain sentence with the exact points it added.
   The score is literally the sum of the reasons on screen (there is a unit test
   that asserts this).
4. See your trade size as a percentage of all DEX liquidity, the raw numbers,
   the status of every data source, and copy/share a summary to WhatsApp.

![BONK result with full reasoning](screenshots/02-bonk-result.png)

![USDC: live mint + freeze authority, shown not hidden](screenshots/03-usdc-authorities.png)

### Honesty rules

- **No fabricated fallback data, ever.** If a source is down or rate-limits us,
  that signal reads *"tidak diketahui / unknown"*, adds 0 points, and lowers the
  data-completeness figure. A token with almost no data gets
  *"Data belum cukup — jangan beli buta"*, never a fake "safe".
- The IDR/USD rate is always sourced from CoinGecko (the token's own IDR+USD
  pair, or CoinGecko's USDC pair), never hard-coded.
- Prices are labelled by source; derived Rupiah values say they are derived.
- Not financial advice, stated in the product.

## How the CoinGecko API is used

CoinGecko is the core of the product: it decides identity, listing status,
price in Rupiah, and on-chain market structure.

| Call | What CekDulu does with it |
|---|---|
| `GET /api/v3/simple/token_price/solana?contract_addresses={mint}&vs_currencies=usd,idr&include_24hr_change=true&include_24hr_vol=true&include_last_updated_at=true` | Listing status (a row exists = listed), USD **and IDR** price, 24h change, 24h volume, freshness timestamp. Drives the "listed", "volatility" signals and the Rupiah conversion. |
| `GET /api/v2/networks/solana/tokens/{mint}` (GeckoTerminal) | Token identity (name, symbol, image, `coingecko_coin_id`), total DEX reserve in USD, 24h DEX volume, FDV, on-chain price when CoinGecko has no listing. Drives the "liquidity" and "volume" signals — the two heaviest in the score. |
| `GET /api/v2/networks/solana/tokens/{mint}/pools` (GeckoTerminal) | Pool list, oldest pool age, top pool by reserve, per-pool 24h change. Drives the "pool age" signal and the trade-size-vs-liquidity warning. |
| `GET /api/v3/coins/solana/contract/{mint}` | Richer identity (market-cap rank, homepage, official image) when an API key is configured; skipped keyless to stay inside rate limits. |

Details learned the hard way and handled in code:

- Keyless `simple/token_price` allows **exactly one contract address** per
  request (two addresses → HTTP 400, `error_code 10012`, verified live). So the
  IDR/USD fallback is a separate, 15-minute-cached USDC call, made only when the
  token itself has no IDR pair.
- 60-second per-mint cache, timeouts, and one backoff retry honouring
  `Retry-After` on 429/5xx.
- Optional server-side `COINGECKO_API_KEY` (Pro/Analyst or Demo) via `.env`;
  the key never reaches the browser and is never committed. **Keyless works.**
- **Attribution** — "Data pasar & on-chain oleh CoinGecko · GeckoTerminal" — is
  in the footer of every page and again inside every result, next to the data,
  plus deep links back to the coin on CoinGecko and its pools on GeckoTerminal.

## How Solana is used

Read-only JSON-RPC against `https://api.mainnet-beta.solana.com`
(overridable with `SOLANA_RPC_URL`). CekDulu never asks for a wallet, never
signs, never sends a transaction.

| Call | What CekDulu does with it |
|---|---|
| `getAccountInfo` (`jsonParsed`) | Proves the address is actually an SPL mint (a wallet or pool address gets a clear "that's not a token" instead of a score), and reads **mint authority, freeze authority**, decimals, supply, token program and slot. |
| `getTokenLargestAccounts` | Holder concentration: % of supply in the 10 largest accounts, computed with `BigInt` against on-chain supply, with the caveat that pools/exchanges may be included. |

The public RPC rate-limits `getTokenLargestAccounts` routinely (we observed
HTTP 429 during development), so that call is isolated, not retried, and its
signal degrades to an honest "unknown" while the other seven signals still
score. Point `SOLANA_RPC_URL` at a dedicated RPC and it fills in.

Mint addresses are validated locally first: real base58 decoding to exactly
32 bytes, so an EVM address or a truncated paste fails instantly with a
friendly message instead of burning API quota.

## The score, in full

0–100, higher = riskier, capped at 100. Eight signals plus your trade size:

| Signal | Points |
|---|---|
| Not listed on CoinGecko | +15 |
| DEX liquidity < $10k / $50k / $250k / $1M | +30 / +22 / +14 / +7 |
| DEX 24h volume < $1k / $10k / $100k | +15 / +10 / +5 |
| Oldest pool < 1 / 7 / 30 days | +15 / +10 / +5 |
| Mint authority still active | +15 |
| Freeze authority still active | +10 |
| Top-10 accounts > 70% / 50% / 30% of supply | +15 / +10 / +5 |
| 24h move > 50% / 25% / 10% | +10 / +6 / +3 |
| Your buy > 5% / 1% / 0.25% of DEX liquidity | +15 / +8 / +4 |

Verdict: `<30` relatively OK · `30–54` caution · `≥55` high risk · too little
data → "not enough data". (25 points alone is live mint+freeze authority —
true of USDC — so it is shown loudly without becoming the whole verdict.)

## Run it

Requires Node ≥ 20. **Zero dependencies, no install step, no keys.**

```bash
node server.mjs
# → http://localhost:3000
```

Optional configuration: copy `.env.example` to `.env` (port, CoinGecko key,
Solana RPC). `.env` is git-ignored.

```bash
node --test          # 10 unit tests: validation + scoring
curl "http://localhost:3000/api/check?mint=DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263&amount_idr=500000"
```

API: `GET /api/check?mint=…&amount_idr=…` returns identity, price, on-chain
facts, Solana account facts, per-source status, and the full scored reasoning
in both languages. `GET /api/health` for uptime checks. Deep links work:
`/?mint=…&amount=500000&lang=en`.

## Project layout

```
server.mjs            zero-dependency Node server + API + caching/backoff
lib/cekdulu.mjs       pure validation and transparent scoring (unit-tested)
public/               mobile-first UI, Indonesian/English, no framework
test/cekdulu.test.mjs node --test suite
screenshots/          real captures of the running app
demo-script.md        ≤3-minute demo storyboard + narration
```

## Limitations, plainly

- Signals are public and point-in-time. A clean score does not mean a token is
  a good investment, or that it cannot be rugged through liquidity removal,
  social engineering or a compromised pool.
- Holder concentration depends on the public RPC and is often "unknown" keyless.
- GeckoTerminal's total reserve can double-count across pools for very large
  assets (e.g. wrapped SOL); it is shown as reported by the source.
- Token-2022 extensions (transfer fees, transfer hooks, permanent delegate)
  are not yet decoded — the single most valuable next signal.
- No honeypot simulation: CekDulu reads state, it does not simulate a sell.

## Next

Token-2022 extension warnings, a shareable result image for WhatsApp/Telegram,
a Telegram bot front-end (where these links actually circulate), watchlists
with liquidity-drop alerts via CoinGecko on-chain data, and more local
currencies on the same engine.

---

Market & on-chain data by [CoinGecko](https://www.coingecko.com) /
[GeckoTerminal](https://www.geckoterminal.com). Account data via Solana public
RPC. Not financial advice.
