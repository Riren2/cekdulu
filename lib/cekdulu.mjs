// CekDulu — pure validation + transparent, rule-based risk scoring.
// No network, no black box: every point in the score is returned as a
// human-readable reason (Indonesian + English) so the UI can show its work.

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Decode a base58 string to bytes, or return null if any char is invalid. */
export function base58Decode(str) {
  if (typeof str !== 'string' || str.length === 0) return null;
  const bytes = [0];
  for (const ch of str) {
    const val = BASE58.indexOf(ch);
    if (val === -1) return null;
    let carry = val;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  // Leading '1's are leading zero bytes.
  let zeros = 0;
  while (zeros < str.length && str[zeros] === '1') zeros++;
  const out = new Uint8Array(zeros + (bytes.length === 1 && bytes[0] === 0 ? 0 : bytes.length));
  for (let i = 0; i < bytes.length; i++) {
    if (bytes.length === 1 && bytes[0] === 0) break;
    out[out.length - 1 - i] = bytes[i];
  }
  return out;
}

/** A Solana mint is a base58-encoded 32-byte public key. */
export function validateMint(mint) {
  if (typeof mint !== 'string') return { ok: false, error: 'mint_required' };
  const m = mint.trim();
  if (m.length < 32 || m.length > 44) return { ok: false, error: 'mint_length' };
  const bytes = base58Decode(m);
  if (!bytes || bytes.length !== 32) return { ok: false, error: 'mint_base58' };
  return { ok: true, mint: m };
}

/** Rupiah amount: a positive, sane number. Accepts "500.000" / "500000" / 500000. */
export function validateAmountIdr(raw) {
  let n;
  if (typeof raw === 'number') n = raw;
  else if (typeof raw === 'string') {
    // Indonesian users type 500.000 or 500rb-style separators; keep digits only
    // when the string is purely digits + thousand separators.
    const s = raw.trim().replace(/^rp\s*/i, '');
    if (/^\d{1,3}([.]\d{3})+$/.test(s)) n = Number(s.replace(/\./g, ''));
    else n = Number(s.replace(/,/g, ''));
  }
  if (!Number.isFinite(n) || n <= 0) return { ok: false, error: 'amount_positive' };
  if (n > 1e13) return { ok: false, error: 'amount_too_large' };
  return { ok: true, amountIdr: n };
}

const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

export const fmtUsd = (v) =>
  v === null ? '—' : '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 0 : 2 });

/**
 * Score a token from already-fetched facts. Any fact may be null (= unknown /
 * source unavailable). Unknowns add 0 points but are reported honestly and
 * lower the data-completeness figure — we never invent a value.
 *
 * facts: {
 *   coingeckoListed: boolean|null,   // null = CoinGecko unreachable
 *   liquidityUsd: number|null,       // total DEX reserve (GeckoTerminal)
 *   volume24hUsd: number|null,       // DEX 24h volume
 *   poolAgeDays: number|null,        // age of oldest known pool
 *   mintAuthority: string|null|undefined,   // undefined = RPC unavailable
 *   freezeAuthority: string|null|undefined,
 *   top10Pct: number|null,           // % of supply in 10 largest accounts
 *   change24hPct: number|null,
 *   tradeUsd: number|null,           // user's intended buy, in USD
 *   hasPrice: boolean,
 * }
 */
export function scoreToken(facts) {
  const reasons = [];
  const add = (id, points, status, idText, enText) =>
    reasons.push({ id, points, status, text: { id: idText, en: enText } });
  let known = 0;
  const TOTAL_SIGNALS = 8;

  // 1) Listed on CoinGecko?
  if (facts.coingeckoListed === null || facts.coingeckoListed === undefined) {
    add('listed', 0, 'unknown',
      'CoinGecko tidak bisa dihubungi saat ini, jadi status listing belum diketahui.',
      'CoinGecko could not be reached, so listing status is unknown.');
  } else if (facts.coingeckoListed) {
    known++;
    add('listed', 0, 'good',
      'Token ini terdaftar di CoinGecko.',
      'This token is listed on CoinGecko.');
  } else {
    known++;
    add('listed', 15, 'bad',
      'Token ini belum terdaftar di CoinGecko — belum ada yang memverifikasi identitasnya.',
      'This token is not listed on CoinGecko — nobody has verified its identity yet.');
  }

  // 2) DEX liquidity — can you actually sell it back?
  const liq = num(facts.liquidityUsd);
  if (liq === null) {
    add('liquidity', 0, 'unknown',
      'Likuiditas di DEX tidak diketahui (data on-chain tidak tersedia).',
      'DEX liquidity is unknown (on-chain data unavailable).');
  } else {
    known++;
    const p = liq < 10_000 ? 30 : liq < 50_000 ? 22 : liq < 250_000 ? 14 : liq < 1_000_000 ? 7 : 0;
    add('liquidity', p, p === 0 ? 'good' : p >= 22 ? 'bad' : 'warn',
      p === 0
        ? `Likuiditas DEX sehat: ${fmtUsd(liq)} — biasanya mudah dijual kembali.`
        : `Likuiditas DEX hanya ${fmtUsd(liq)} — menjual kembali bisa sulit atau harganya jatuh.`,
      p === 0
        ? `Healthy DEX liquidity: ${fmtUsd(liq)} — usually easy to sell back.`
        : `DEX liquidity is only ${fmtUsd(liq)} — selling back may be hard or move the price.`);
  }

  // 3) 24h DEX volume
  const vol = num(facts.volume24hUsd);
  if (vol === null) {
    add('volume', 0, 'unknown',
      'Volume transaksi 24 jam tidak diketahui.',
      '24h trading volume is unknown.');
  } else {
    known++;
    const p = vol < 1_000 ? 15 : vol < 10_000 ? 10 : vol < 100_000 ? 5 : 0;
    add('volume', p, p === 0 ? 'good' : p >= 10 ? 'bad' : 'warn',
      p === 0
        ? `Ramai diperdagangkan: ${fmtUsd(vol)} dalam 24 jam di DEX.`
        : `Sepi: hanya ${fmtUsd(vol)} diperdagangkan dalam 24 jam di DEX.`,
      p === 0
        ? `Actively traded: ${fmtUsd(vol)} in 24h on DEXes.`
        : `Quiet: only ${fmtUsd(vol)} traded in 24h on DEXes.`);
  }

  // 4) Pool age
  const age = num(facts.poolAgeDays);
  if (age === null) {
    add('age', 0, 'unknown',
      'Umur pool tertua tidak diketahui.',
      'Age of the oldest pool is unknown.');
  } else {
    known++;
    const p = age < 1 ? 15 : age < 7 ? 10 : age < 30 ? 5 : 0;
    const d = Math.floor(age);
    add('age', p, p === 0 ? 'good' : p >= 10 ? 'bad' : 'warn',
      p === 0
        ? `Pool tertuanya sudah berumur ${d} hari — bukan token yang baru muncul kemarin.`
        : `Pool tertuanya baru berumur ${d} hari — token sangat baru, belum teruji.`,
      p === 0
        ? `Its oldest pool is ${d} days old — not a token that appeared yesterday.`
        : `Its oldest pool is only ${d} days old — very new and untested.`);
  }

  // 5) Mint authority — can someone print more?
  if (facts.mintAuthority === undefined) {
    add('mint_authority', 0, 'unknown',
      'Mint authority tidak bisa dicek (RPC Solana tidak menjawab).',
      'Mint authority could not be checked (Solana RPC did not answer).');
  } else if (facts.mintAuthority) {
    known++;
    add('mint_authority', 15, 'bad',
      'Masih ada mint authority — pemiliknya bisa mencetak token baru kapan saja dan mengencerkan milikmu.',
      'A mint authority still exists — its owner can print new tokens any time and dilute yours.');
  } else {
    known++;
    add('mint_authority', 0, 'good',
      'Mint authority sudah dimatikan — jumlah token tidak bisa ditambah.',
      'Mint authority is revoked — supply cannot be increased.');
  }

  // 6) Freeze authority — can someone freeze your wallet?
  if (facts.freezeAuthority === undefined) {
    add('freeze_authority', 0, 'unknown',
      'Freeze authority tidak bisa dicek (RPC Solana tidak menjawab).',
      'Freeze authority could not be checked (Solana RPC did not answer).');
  } else if (facts.freezeAuthority) {
    known++;
    add('freeze_authority', 10, 'warn',
      'Masih ada freeze authority — pemiliknya bisa membekukan token di wallet tertentu. Wajar untuk stablecoin, tanda tanya untuk token lain.',
      'A freeze authority still exists — its owner can freeze tokens in specific wallets. Normal for stablecoins, a question mark otherwise.');
  } else {
    known++;
    add('freeze_authority', 0, 'good',
      'Freeze authority sudah dimatikan — tokenmu tidak bisa dibekukan.',
      'Freeze authority is revoked — your tokens cannot be frozen.');
  }

  // 7) Holder concentration (10 largest accounts; may include pools/CEX)
  const top10 = num(facts.top10Pct);
  if (top10 === null) {
    add('concentration', 0, 'unknown',
      'Konsentrasi pemegang tidak bisa dicek saat ini (RPC publik membatasi permintaan).',
      'Holder concentration could not be checked right now (public RPC rate limit).');
  } else {
    known++;
    const p = top10 > 70 ? 15 : top10 > 50 ? 10 : top10 > 30 ? 5 : 0;
    add('concentration', p, p === 0 ? 'good' : p >= 10 ? 'bad' : 'warn',
      `10 akun terbesar memegang ${top10.toFixed(1)}% suplai (bisa termasuk pool/bursa).` +
        (p >= 10 ? ' Kalau satu menjual, harga bisa ambruk.' : ''),
      `The 10 largest accounts hold ${top10.toFixed(1)}% of supply (may include pools/exchanges).` +
        (p >= 10 ? ' If one sells, the price can collapse.' : ''));
  }

  // 8) 24h price swing
  const chg = num(facts.change24hPct);
  if (chg === null) {
    add('volatility', 0, 'unknown',
      'Perubahan harga 24 jam tidak diketahui.',
      '24h price change is unknown.');
  } else {
    known++;
    const a = Math.abs(chg);
    const p = a > 50 ? 10 : a > 25 ? 6 : a > 10 ? 3 : 0;
    add('volatility', p, p === 0 ? 'good' : p >= 6 ? 'bad' : 'warn',
      `Harga bergerak ${chg >= 0 ? '+' : ''}${chg.toFixed(1)}% dalam 24 jam.` +
        (p >= 6 ? ' Ayunan sebesar ini sering berbalik cepat.' : ''),
      `Price moved ${chg >= 0 ? '+' : ''}${chg.toFixed(1)}% in 24h.` +
        (p >= 6 ? ' Swings this big often reverse fast.' : ''));
  }

  // Trade-size check — about *your* amount, shown separately from the 8 signals.
  const trade = num(facts.tradeUsd);
  let tradePctOfLiquidity = null;
  if (trade !== null && liq !== null && liq > 0) {
    tradePctOfLiquidity = (trade / liq) * 100;
    const p = tradePctOfLiquidity > 5 ? 15 : tradePctOfLiquidity > 1 ? 8 : tradePctOfLiquidity > 0.25 ? 4 : 0;
    add('trade_size', p, p === 0 ? 'good' : p >= 8 ? 'bad' : 'warn',
      p === 0
        ? `Belianmu (${fmtUsd(trade)}) kecil dibanding likuiditas pool (${tradePctOfLiquidity.toFixed(2)}%).`
        : `Belianmu (${fmtUsd(trade)}) adalah ${tradePctOfLiquidity.toFixed(2)}% dari seluruh likuiditas DEX — harga bisa terdorong naik saat kamu beli, dan jatuh saat kamu jual.`,
      p === 0
        ? `Your buy (${fmtUsd(trade)}) is small versus pool liquidity (${tradePctOfLiquidity.toFixed(2)}%).`
        : `Your buy (${fmtUsd(trade)}) is ${tradePctOfLiquidity.toFixed(2)}% of all DEX liquidity — you may push the price up buying and down selling.`);
  }

  const score = Math.min(100, reasons.reduce((s, r) => s + r.points, 0));
  const completeness = Math.round((known / TOTAL_SIGNALS) * 100);

  let verdict;
  if (!facts.hasPrice && liq === null) verdict = 'insufficient';
  else if (known <= 2) verdict = 'insufficient';
  else if (score >= 55) verdict = 'high_risk';
  else if (score >= 30) verdict = 'caution'; // 25 alone = live mint+freeze authority (e.g. USDC): shown loudly, not a verdict by itself
  else verdict = 'relatively_ok';

  return { score, verdict, completeness, knownSignals: known, totalSignals: TOTAL_SIGNALS, reasons, tradePctOfLiquidity };
}

export const VERDICTS = {
  relatively_ok: {
    id: 'Relatif aman — tetap cek sendiri',
    en: 'Relatively OK — still do your own check',
  },
  caution: { id: 'Hati-hati — ada tanda bahaya', en: 'Caution — there are warning signs' },
  high_risk: { id: 'Risiko tinggi — pikir dua kali', en: 'High risk — think twice' },
  insufficient: {
    id: 'Data belum cukup — jangan beli buta',
    en: 'Not enough data — do not buy blind',
  },
};
