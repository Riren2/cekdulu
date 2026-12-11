# Submission draft — Superteam × CoinGecko Long Tail

> Draft only. Nothing here has been submitted, published or deployed.
> Track: **Consumer Apps** (one project, one track). Deadline 15 Dec 2026 23:59 UTC / 16 Dec 06:59 WIB.

**Project name:** CekDulu

**One-liner:** Paste a Solana token and an amount in Rupiah, get one
plain-language verdict before you buy — CoinGecko + GeckoTerminal + Solana RPC,
Indonesian first, no wallet.

**What it is**
CekDulu ("check first") is a pre-swap safety check built for Indonesian retail
Solana users, who mostly meet tokens as a mint address forwarded through
WhatsApp or Telegram. Existing tools answer in English, in dollars, across a
price site, a DEX explorer and a block explorer. CekDulu answers on one mobile
screen, in Rupiah, in Indonesian (English toggle included): a verdict, a
0–100 risk score, how many tokens your money buys, whether your trade size is
large versus pool liquidity, and every reason behind the score as a plain
sentence with its exact points.

**How the CoinGecko API is used**
CoinGecko is the core. `simple/token_price/solana` gives listing status, USD
and IDR price, 24h change/volume and freshness; GeckoTerminal's token and
pools endpoints give identity, total DEX reserve, 24h DEX volume, pool age and
top pool — the heaviest signals in the score; `coins/solana/contract/{mint}`
enriches identity when a key is configured. Keyless works (we handle the
one-contract-address keyless limit, caching, and 429 backoff), an optional
server-side key raises limits, and CoinGecko/GeckoTerminal attribution sits in
the footer and inside every result.

**How Solana is used**
Read-only mainnet RPC: `getAccountInfo` proves the address is an SPL mint and
reads mint authority, freeze authority, decimals and supply;
`getTokenLargestAccounts` gives holder concentration. No wallet connection,
no signing, ever.

**Honesty by design**
No fabricated fallback data. Unavailable signals read "unknown", add zero
points and lower a visible data-completeness figure; too little data produces
"not enough data — don't buy blind", not a fake "safe". The score is exactly
the sum of the reasons on screen, asserted by a unit test.

**Tech**
Zero-dependency Node ≥ 20 (`node server.mjs`), no build step, no framework,
10 unit tests (`node --test`), mobile-first UI, shareable deep links and a
copy-to-WhatsApp summary.

**Built during the hackathon**, December 2026, with AI coding tools as the
hackathon encourages.

**Links (to fill in before submitting)**
- GitHub (public): _TODO_
- Live demo: _TODO_
- Video (≤3 min): _TODO — script in `demo-script.md`_
- Screenshots: `screenshots/01-home-mobile.png`, `02-bonk-result.png`, `03-usdc-authorities.png`

**Still to do before any submission**
1. Optional: request the free Analyst API key (form closes 12 Dec 23:59 UTC) — app works keyless either way; key goes in `.env`, never in git.
2. Create the public GitHub repo, push, verify `.env` is absent and README screenshots render.
3. Deploy the live demo (any Node host; `PORT` is respected) and re-test SOL/BONK/USDC on the deployed URL.
4. Record the ≤3-minute video from `demo-script.md` using real live data.
5. Re-read the official rules page once more on submission day (track, required fields, attribution wording) and submit only with the owner's explicit go-ahead.
