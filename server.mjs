// CekDulu server — zero dependencies, Node >= 20.  Run:  node server.mjs
//
// Data sources (all read-only; this app never asks for a wallet, never signs):
//   1. CoinGecko API          — /simple/token_price/solana (+ contract detail when a key is set)
//   2. GeckoTerminal API      — CoinGecko's on-chain API: token + pools on Solana DEXes
//   3. Solana public RPC      — getAccountInfo, getTokenLargestAccounts
//
// Honesty rules baked in: no fabricated fallback data. If a source fails or
// rate-limits us, that field comes back null and the UI says so.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateMint, validateAmountIdr, scoreToken, VERDICTS } from './lib/cekdulu.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));

const PORT = Number(process.env.PORT || 3000);
const CG_KEY = process.env.COINGECKO_API_KEY || '';
const CG_KEY_TYPE = (process.env.COINGECKO_API_KEY_TYPE || 'pro').toLowerCase(); // pro | demo
const SOLANA_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const CACHE_TTL_MS = 60_000;

const cache = new Map(); // mint -> { at, facts }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function coingeckoBase() {
  return CG_KEY && CG_KEY_TYPE === 'pro'
    ? 'https://pro-api.coingecko.com/api/v3'
    : 'https://api.coingecko.com/api/v3';
}
function coingeckoHeaders() {
  const h = { accept: 'application/json' };
  if (CG_KEY) h[CG_KEY_TYPE === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = CG_KEY;
  return h;
}

/** Fetch JSON with timeout + one backoff retry on 429/5xx. Returns {ok,status,data}. */
async function fetchJson(url, { headers = {}, method = 'GET', body, retries = 1 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        body,
        headers: { 'user-agent': 'CekDulu/0.1 (Superteam x CoinGecko Long Tail hackathon)', ...headers },
        signal: AbortSignal.timeout(10_000),
      });
      const text = await res.text();
      let data = null;
      try { data = JSON.parse(text); } catch { /* non-JSON error page */ }
      // Solana public RPC signals rate limiting in the JSON body too.
      const rpc429 = data?.error?.code === 429;
      if ((res.status === 429 || rpc429 || res.status >= 500) && attempt < retries) {
        const retryAfter = Number(res.headers.get('retry-after'));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 4000) : 1200 * (attempt + 1));
        continue;
      }
      return { ok: res.ok && !rpc429, status: rpc429 ? 429 : res.status, data };
    } catch (err) {
      if (attempt < retries) { await sleep(600); continue; }
      return { ok: false, status: 0, data: null, error: String(err?.name || err) };
    }
  }
}

let fxCache = { at: 0, value: null };
async function coingeckoIdrPerUsd() {
  if (fxCache.value && Date.now() - fxCache.at < 15 * 60_000) return fxCache.value;
  const r = await fetchJson(
    `${coingeckoBase()}/simple/token_price/solana?contract_addresses=${USDC_MINT}&vs_currencies=usd,idr`,
    { headers: coingeckoHeaders() },
  );
  const row = r.ok ? r.data?.[USDC_MINT] : null;
  const value = row?.usd && row?.idr ? row.idr / row.usd : null;
  if (value) fxCache = { at: Date.now(), value };
  return value;
}

async function solanaRpc(method, params, retries = 1) {
  return fetchJson(SOLANA_RPC, {
    retries,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
}

/**
 * Fetch every fact we can about a mint. Each source is independent: one
 * failing never blocks the others, and `sources` reports exactly what happened.
 */
async function fetchFacts(mint) {
  const hit = cache.get(mint);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { ...hit.facts, cached: true };

  const sources = {};
  // Keyless CoinGecko allows exactly ONE contract address per request
  // (verified live: two addresses -> HTTP 400, error_code 10012).
  const cgUrl =
    `${coingeckoBase()}/simple/token_price/solana?contract_addresses=${mint}` +
    `&vs_currencies=usd,idr&include_24hr_change=true&include_24hr_vol=true&include_last_updated_at=true`;

  const [cg, gtToken, gtPools, rpcAccount] = await Promise.all([
    fetchJson(cgUrl, { headers: coingeckoHeaders() }),
    fetchJson(`https://api.geckoterminal.com/api/v2/networks/solana/tokens/${mint}`, { headers: { accept: 'application/json' } }),
    fetchJson(`https://api.geckoterminal.com/api/v2/networks/solana/tokens/${mint}/pools?page=1`, { headers: { accept: 'application/json' } }),
    solanaRpc('getAccountInfo', [mint, { encoding: 'jsonParsed' }]),
  ]);
  // Largest-accounts is the most rate-limited public-RPC call; ask for it last,
  // on its own, so a 429 there never poisons the rest.
  const rpcLargest = await solanaRpc('getTokenLargestAccounts', [mint], 0) // no retry: public RPC 429s here routinely, show 'unknown' fast;

  sources.coingecko = cg.ok ? 'ok' : `unavailable (${cg.status || 'network'})`;
  sources.geckoterminal = gtToken.ok ? 'ok' : gtToken.status === 404 ? 'not_found' : `unavailable (${gtToken.status || 'network'})`;
  sources.solana_rpc = rpcAccount.ok ? 'ok' : `unavailable (${rpcAccount.status || 'network'})`;
  sources.solana_largest_accounts = rpcLargest.ok ? 'ok' : `unavailable (${rpcLargest.status || 'network'})`;

  // --- CoinGecko ---
  const cgRow = cg.ok ? cg.data?.[mint] : undefined;
  const coingeckoListed = cg.ok ? Boolean(cgRow) : null;
  // IDR-per-USD, always sourced, never invented: from this token's own
  // CoinGecko IDR+USD pair when it has one, otherwise from CoinGecko's USDC
  // pair (cached 15 minutes, so unlisted tokens cost at most one extra call).
  let idrPerUsd = cgRow?.usd && cgRow?.idr ? cgRow.idr / cgRow.usd : null;
  if (!idrPerUsd) idrPerUsd = await coingeckoIdrPerUsd();

  // Optional richer identity when a CoinGecko key is configured (keyless stays
  // within rate limits by skipping this second call).
  let contractDetail = null;
  if (CG_KEY && coingeckoListed) {
    const d = await fetchJson(`${coingeckoBase()}/coins/solana/contract/${mint}`, { headers: coingeckoHeaders() });
    if (d.ok) {
      contractDetail = {
        name: d.data?.name ?? null,
        symbol: d.data?.symbol?.toUpperCase() ?? null,
        image: d.data?.image?.large ?? null,
        coingeckoId: d.data?.id ?? null,
        marketCapRank: d.data?.market_cap_rank ?? null,
        homepage: d.data?.links?.homepage?.find(Boolean) ?? null,
      };
      sources.coingecko_contract = 'ok';
    } else sources.coingecko_contract = `unavailable (${d.status || 'network'})`;
  }

  // --- GeckoTerminal (CoinGecko on-chain) ---
  const gt = gtToken.ok ? gtToken.data?.data?.attributes : null;
  const pools = gtPools.ok && Array.isArray(gtPools.data?.data) ? gtPools.data.data : [];
  const poolRows = pools.map((p) => {
    const a = p.attributes || {};
    return {
      name: a.name ?? null,
      address: a.address ?? null,
      dex: p.relationships?.dex?.data?.id ?? null,
      reserveUsd: a.reserve_in_usd != null ? Number(a.reserve_in_usd) : null,
      volume24hUsd: a.volume_usd?.h24 != null ? Number(a.volume_usd.h24) : null,
      createdAt: a.pool_created_at ?? null,
      change24hPct: a.price_change_percentage?.h24 != null ? Number(a.price_change_percentage.h24) : null,
    };
  });
  const createdTimes = poolRows.map((p) => Date.parse(p.createdAt)).filter(Number.isFinite);
  const poolAgeDays = createdTimes.length ? (Date.now() - Math.min(...createdTimes)) / 86_400_000 : null;
  const topPool = [...poolRows].sort((a, b) => (b.reserveUsd || 0) - (a.reserveUsd || 0))[0] || null;

  // --- Solana RPC ---
  const account = rpcAccount.ok ? rpcAccount.data?.result?.value : undefined;
  const parsed = account?.data?.parsed;
  const isMint = rpcAccount.ok ? parsed?.type === 'mint' : null;
  const info = isMint ? parsed.info : null;
  const decimals = info?.decimals ?? (gt?.decimals ?? null);
  const supplyRaw = info?.supply ?? null;

  let top10Pct = null;
  const largest = rpcLargest.ok ? rpcLargest.data?.result?.value : null;
  if (Array.isArray(largest) && largest.length && supplyRaw) {
    try {
      const supply = BigInt(supplyRaw);
      if (supply > 0n) {
        const top10 = largest.slice(0, 10).reduce((s, a) => s + BigInt(a.amount), 0n);
        top10Pct = Number((top10 * 1_000_000n) / supply) / 10_000;
      }
    } catch { top10Pct = null; }
  }

  // --- Price: CoinGecko first, on-chain second, always labelled ---
  let priceUsd = cgRow?.usd ?? null;
  let priceIdr = cgRow?.idr ?? null;
  let priceSource = priceUsd != null ? 'coingecko' : null;
  if (priceUsd == null && gt?.price_usd != null) {
    priceUsd = Number(gt.price_usd);
    priceSource = 'geckoterminal';
  }
  let idrDerived = false;
  if (priceIdr == null && priceUsd != null && idrPerUsd) {
    priceIdr = priceUsd * idrPerUsd;
    idrDerived = true;
  }

  const facts = {
    mint,
    checkedAt: new Date().toISOString(),
    sources,
    isMint,
    identity: {
      name: contractDetail?.name ?? gt?.name ?? null,
      symbol: contractDetail?.symbol ?? (gt?.symbol ? String(gt.symbol).toUpperCase() : null),
      image: contractDetail?.image ?? gt?.image_url ?? null,
      coingeckoId: contractDetail?.coingeckoId ?? gt?.coingecko_coin_id ?? null,
      marketCapRank: contractDetail?.marketCapRank ?? null,
      homepage: contractDetail?.homepage ?? null,
    },
    price: {
      usd: priceUsd,
      idr: priceIdr,
      source: priceSource,
      idrDerived,
      idrPerUsd,
      change24hPct: cgRow?.usd_24h_change ?? topPool?.change24hPct ?? null,
      coingeckoVolume24hUsd: cgRow?.usd_24h_vol ?? null,
      lastUpdatedAt: cgRow?.last_updated_at ? new Date(cgRow.last_updated_at * 1000).toISOString() : null,
    },
    onchain: {
      liquidityUsd: gt?.total_reserve_in_usd != null ? Number(gt.total_reserve_in_usd) : null,
      volume24hUsd: gt?.volume_usd?.h24 != null ? Number(gt.volume_usd.h24) : null,
      fdvUsd: gt?.fdv_usd != null ? Number(gt.fdv_usd) : null,
      poolAgeDays,
      poolCount: poolRows.length || null,
      topPool,
      pools: poolRows.slice(0, 5),
    },
    solana: {
      decimals,
      supplyRaw,
      supply: supplyRaw && decimals != null ? Number(BigInt(supplyRaw)) / 10 ** decimals : null,
      mintAuthority: rpcAccount.ok ? (info ? info.mintAuthority : null) : undefined,
      freezeAuthority: rpcAccount.ok ? (info ? info.freezeAuthority : null) : undefined,
      program: account?.data?.program ?? null,
      top10Pct,
      slot: rpcAccount.data?.result?.context?.slot ?? null,
    },
    coingeckoListed,
  };
  cache.set(mint, { at: Date.now(), facts });
  return { ...facts, cached: false };
}

export async function check(mint, amountIdr) {
  const f = await fetchFacts(mint);
  if (f.isMint === false) {
    return { error: 'not_a_mint', mint, sources: f.sources, checkedAt: f.checkedAt };
  }
  const tradeUsd = f.price.idrPerUsd ? amountIdr / f.price.idrPerUsd : null;
  const tokensReceived = f.price.idr ? amountIdr / f.price.idr : null;
  const result = scoreToken({
    coingeckoListed: f.coingeckoListed,
    liquidityUsd: f.onchain.liquidityUsd,
    volume24hUsd: f.onchain.volume24hUsd,
    poolAgeDays: f.onchain.poolAgeDays,
    mintAuthority: f.solana.mintAuthority,
    freezeAuthority: f.solana.freezeAuthority,
    top10Pct: f.solana.top10Pct,
    change24hPct: f.price.change24hPct,
    tradeUsd,
    hasPrice: f.price.usd != null,
  });
  return {
    ...f,
    input: { amountIdr, tradeUsd, tokensReceived },
    risk: { ...result, verdictText: VERDICTS[result.verdict] },
    attribution: 'Market & on-chain data by CoinGecko / GeckoTerminal. Account data via Solana public RPC.',
    disclaimer: {
      id: 'Bukan saran keuangan. Skor ini hanya membaca sinyal publik saat dicek; token yang terlihat aman tetap bisa jatuh atau jadi penipuan.',
      en: 'Not financial advice. This score only reads public signals at check time; a token that looks fine can still crash or be a scam.',
    },
  };
}

// ---------------------------------------------------------------- HTTP layer
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, app: 'CekDulu', coingeckoKeyConfigured: Boolean(CG_KEY) });
    }
    if (url.pathname === '/api/check') {
      const v = validateMint(url.searchParams.get('mint') || '');
      if (!v.ok) return sendJson(res, 400, { error: v.error });
      const a = validateAmountIdr(url.searchParams.get('amount_idr') ?? '500000');
      if (!a.ok) return sendJson(res, 400, { error: a.error });
      const out = await check(v.mint, a.amountIdr);
      return sendJson(res, out.error ? 404 : 200, out);
    }
    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'not_found' });

    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const path = normalize(join(ROOT, 'public', rel));
    if (!path.startsWith(join(ROOT, 'public'))) { res.writeHead(403); return res.end('Forbidden'); }
    const file = await readFile(path);
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
    res.end(file);
  } catch (err) {
    if (err?.code === 'ENOENT') { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    console.error(err);
    sendJson(res, 500, { error: 'internal' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => {
    console.log(`CekDulu jalan di http://localhost:${PORT}  (CoinGecko: ${CG_KEY ? CG_KEY_TYPE + ' key' : 'keyless'})`);
  });
}
