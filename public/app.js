'use strict';
/* CekDulu frontend — no framework, no wallet, no tracking.
   All numbers come from /api/check; anything the API could not verify is
   shown as "tidak diketahui / unknown", never guessed. */

const STRINGS = {
  id: {
    kicker: 'Untuk pengguna Solana di Indonesia',
    headline: 'Sebelum beli token,<br><em>cek dulu.</em>',
    sub: 'Tempel alamat token Solana dan nominal Rupiahmu. Kami baca data CoinGecko dan blockchain Solana, lalu kasih satu kesimpulan dengan bahasa manusia — bukan dashboard penuh jargon.',
    trust1: 'Tanpa connect wallet', trust2: 'Skor terbuka, bukan kotak hitam', trust3: 'Gratis, tanpa daftar',
    mintLabel: 'Alamat token (mint) Solana', paste: 'Tempel', try: 'Coba:',
    amountLabel: 'Mau beli berapa?', go: 'Cek token ini',
    noWallet: 'Kami tidak pernah meminta wallet, tanda tangan, atau seed phrase. Hanya membaca data publik.',
    loading: 'Lagi membaca CoinGecko, pool DEX, dan akun token di Solana…',
    howTitle: 'Kenapa ini penting?',
    s1t: 'Token palsu mirip aslinya', s1p: 'Nama dan logo gampang ditiru. Alamat mint tidak. CekDulu memeriksa alamatnya, bukan namanya.',
    s2t: 'Bisa beli ≠ bisa jual', s2p: 'Likuiditas tipis artinya belianmu sendiri bisa menggerakkan harga, dan keluar bisa jauh lebih mahal daripada masuk.',
    s3t: 'Authority masih hidup?', s3p: 'Kalau mint atau freeze authority masih aktif, seseorang masih bisa mencetak token baru atau membekukan wallet. Kami cek langsung ke Solana.',
    dataBy: 'Data pasar & on-chain oleh',
    footerNote: 'Bukan saran keuangan. CekDulu membaca sinyal publik saat kamu mengecek; keputusan tetap milikmu.',
    errMint: 'Alamat itu bukan alamat Solana yang valid. Periksa lagi hasil copy-nya — harus 32–44 karakter.',
    errAmount: 'Nominal Rupiahnya harus lebih dari nol.',
    errNotMint: 'Alamat ini ada, tapi bukan token (mint) di Solana. Mungkin itu alamat wallet atau pool.',
    errNet: 'Server tidak bisa dihubungi. Coba lagi sebentar lagi.',
    riskScore: 'skor risiko', of100: 'dari 100',
    youGet: (amt, tokens, sym) => `Dengan <b>${amt}</b> kamu dapat kira-kira <b>${tokens} ${sym}</b> — sebelum fee dan slippage.`,
    youGetUnknown: 'Harga token ini tidak bisa diverifikasi, jadi kami tidak akan mengarang jumlah yang kamu dapat.',
    signals: (k, t, c) => `${k} dari ${t} sinyal berhasil dicek (${c}% data). Skor lebih tinggi = lebih berisiko.`,
    why: 'Kenapa skornya segini?', whyHint: 'Setiap poin ditunjukkan. Tidak ada yang disembunyikan.',
    facts: 'Angkanya', factsHint: 'Langsung dari sumbernya, saat kamu mengecek.',
    price: 'Harga', change: '24 jam', liquidity: 'Likuiditas DEX', volume: 'Volume DEX 24 jam',
    poolAge: 'Pool tertua', pools: 'Pool ditemukan', supply: 'Suplai', decimals: 'Desimal',
    mintAuth: 'Mint authority', freezeAuth: 'Freeze authority', top10: '10 akun terbesar',
    yourBuy: 'Belianmu vs likuiditas', listed: 'Terdaftar di CoinGecko',
    yes: 'Ya', no: 'Tidak', unknown: 'Tidak diketahui', revoked: 'Sudah dimatikan', active: 'Masih aktif',
    days: 'hari', copy: 'Salin ringkasan', copied: 'Tersalin ✓', share: 'Bagikan',
    viewCg: 'Lihat di CoinGecko', viewGt: 'Pool di GeckoTerminal', viewSol: 'Akun di Solscan',
    sources: 'Sumber & status', checkedAt: 'Dicek', derivedIdr: 'Rupiah dihitung dari kurs IDR/USD CoinGecko',
    priceFrom: { coingecko: 'harga CoinGecko', geckoterminal: 'harga on-chain GeckoTerminal' },
    unnamed: 'Token tanpa nama terverifikasi',
  },
  en: {
    kicker: 'For Solana users in Indonesia',
    headline: 'Before you buy a token,<br><em>check it first.</em>',
    sub: 'Paste a Solana token address and your amount in Rupiah. We read CoinGecko and the Solana blockchain, then give you one plain-language verdict — not a jargon dashboard.',
    trust1: 'No wallet connection', trust2: 'Open score, no black box', trust3: 'Free, no sign-up',
    mintLabel: 'Solana token (mint) address', paste: 'Paste', try: 'Try:',
    amountLabel: 'How much do you want to buy?', go: 'Check this token',
    noWallet: 'We never ask for a wallet, a signature, or a seed phrase. Public data only.',
    loading: 'Reading CoinGecko, DEX pools, and the token account on Solana…',
    howTitle: 'Why this matters',
    s1t: 'Fakes look like the real thing', s1p: 'Names and logos are easy to copy. Mint addresses are not. CekDulu checks the address, not the name.',
    s2t: 'Can buy ≠ can sell', s2p: 'Thin liquidity means your own buy can move the price, and getting out can cost far more than getting in.',
    s3t: 'Is an authority still alive?', s3p: 'If mint or freeze authority is still active, someone can still print tokens or freeze wallets. We check Solana directly.',
    dataBy: 'Market & on-chain data by',
    footerNote: 'Not financial advice. CekDulu reads public signals at the moment you check; the decision stays yours.',
    errMint: 'That is not a valid Solana address. Check what you copied — it should be 32–44 characters.',
    errAmount: 'The Rupiah amount must be more than zero.',
    errNotMint: 'This address exists, but it is not a token (mint) on Solana. It may be a wallet or a pool.',
    errNet: 'Could not reach the server. Try again in a moment.',
    riskScore: 'risk score', of100: 'of 100',
    youGet: (amt, tokens, sym) => `For <b>${amt}</b> you would get roughly <b>${tokens} ${sym}</b> — before fees and slippage.`,
    youGetUnknown: 'This token’s price could not be verified, so we will not invent how much you would get.',
    signals: (k, t, c) => `${k} of ${t} signals checked (${c}% data). Higher score = riskier.`,
    why: 'Why this score?', whyHint: 'Every point is shown. Nothing is hidden.',
    facts: 'The numbers', factsHint: 'Straight from the source, at the moment you checked.',
    price: 'Price', change: '24h', liquidity: 'DEX liquidity', volume: 'DEX 24h volume',
    poolAge: 'Oldest pool', pools: 'Pools found', supply: 'Supply', decimals: 'Decimals',
    mintAuth: 'Mint authority', freezeAuth: 'Freeze authority', top10: '10 largest accounts',
    yourBuy: 'Your buy vs liquidity', listed: 'Listed on CoinGecko',
    yes: 'Yes', no: 'No', unknown: 'Unknown', revoked: 'Revoked', active: 'Still active',
    days: 'days', copy: 'Copy summary', copied: 'Copied ✓', share: 'Share',
    viewCg: 'View on CoinGecko', viewGt: 'Pools on GeckoTerminal', viewSol: 'Account on Solscan',
    sources: 'Sources & status', checkedAt: 'Checked', derivedIdr: 'Rupiah derived from CoinGecko IDR/USD',
    priceFrom: { coingecko: 'CoinGecko price', geckoterminal: 'GeckoTerminal on-chain price' },
    unnamed: 'Token with no verified name',
  },
};

let lang = localStorage.getItem('cekdulu-lang') || 'id';
let last = null;
const $ = (s) => document.querySelector(s);
const t = () => STRINGS[lang];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t()[el.dataset.i18n] ?? ''; });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t()[el.dataset.i18nHtml] ?? ''; });
  $('#lang-id').classList.toggle('on', lang === 'id');
  $('#lang-en').classList.toggle('on', lang === 'en');
  localStorage.setItem('cekdulu-lang', lang);
  if (last) render(last);
}

const nf = (opts) => new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US', opts);
const idr = (v) => v == null ? t().unknown : 'Rp' + nf({ maximumFractionDigits: v < 1 ? 6 : v < 100 ? 2 : 0 }).format(v);
const usd = (v) => v == null ? t().unknown : '$' + new Intl.NumberFormat('en-US', { maximumFractionDigits: v < 0.01 ? 8 : v < 100 ? 4 : 0 }).format(v);
const amount = (v) => v == null ? '—' : nf({ maximumFractionDigits: v < 1 ? 6 : v < 1000 ? 4 : 0 }).format(v);
const pct = (v, d = 1) => v == null ? t().unknown : `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`;

function parseAmount(s) {
  const clean = String(s).trim().replace(/^rp\s*/i, '');
  if (/^\d{1,3}([.]\d{3})+$/.test(clean)) return Number(clean.replace(/\./g, ''));
  return Number(clean.replace(/[^\d]/g, ''));
}

async function run() {
  const noScroll = new URLSearchParams(location.search).has('noscroll');
  const mint = $('#mint').value.trim();
  const amt = parseAmount($('#amount').value);
  const err = $('#form-error');
  err.hidden = true;
  if (!mint) { err.textContent = t().errMint; err.hidden = false; return; }
  if (!amt || amt <= 0) { err.textContent = t().errAmount; err.hidden = false; return; }

  $('#go').disabled = true;
  $('#loading').hidden = false;
  $('#result').hidden = true;
  try {
    const res = await fetch(`/api/check?mint=${encodeURIComponent(mint)}&amount_idr=${amt}`);
    const data = await res.json();
    if (!res.ok) {
      err.textContent = data.error === 'not_a_mint' ? t().errNotMint
        : String(data.error || '').startsWith('amount') ? t().errAmount : t().errMint;
      err.hidden = false;
      return;
    }
    last = data;
    render(data);
    history.replaceState(null, '', `?mint=${encodeURIComponent(mint)}&amount=${amt}`);
    if (!noScroll) $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch {
    err.textContent = t().errNet;
    err.hidden = false;
  } finally {
    $('#go').disabled = false;
    $('#loading').hidden = true;
  }
}

function fact(label, value, note) {
  return `<div><dt>${esc(label)}</dt><dd>${esc(value)}${note ? `<small>${esc(note)}</small>` : ''}</dd></div>`;
}

function render(d) {
  const s = t();
  const sym = d.identity.symbol || 'token';
  const name = d.identity.name || s.unnamed;
  const icons = { good: '✓', warn: '!', bad: '✕', unknown: '?' };
  const auth = (v) => v === undefined ? s.unknown : v ? s.active : s.revoked;
  const priceNote = [d.price.source ? s.priceFrom[d.price.source] : null, d.price.idrDerived ? s.derivedIdr : null]
    .filter(Boolean).join(' · ');

  const links = [
    d.identity.coingeckoId ? `<a target="_blank" rel="noopener" href="https://www.coingecko.com/en/coins/${encodeURIComponent(d.identity.coingeckoId)}">${s.viewCg}</a>` : '',
    `<a target="_blank" rel="noopener" href="https://www.geckoterminal.com/solana/tokens/${encodeURIComponent(d.mint)}">${s.viewGt}</a>`,
    `<a target="_blank" rel="noopener" href="https://solscan.io/token/${encodeURIComponent(d.mint)}">${s.viewSol}</a>`,
  ].join('');

  $('#result').innerHTML = `
  <div class="verdict ${esc(d.risk.verdict)}">
    <div class="tokenline">
      ${d.identity.image ? `<img src="${esc(d.identity.image)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=ph>?</span>'">` : `<span class="ph">?</span>`}
      <div><h2>${esc(name)}${d.identity.symbol ? ` <span style="opacity:.75">${esc(d.identity.symbol)}</span>` : ''}</h2>
      <div class="mintaddr">${esc(d.mint)}</div></div>
    </div>
    <div class="verdict-grid">
      <div class="ring" style="--p:${d.risk.score}"><div><b>${d.risk.score}</b><small>${s.riskScore}</small><small>${s.of100}</small></div></div>
      <div>
        <h3>${esc(d.risk.verdictText[lang])}</h3>
        <p class="get">${d.input.tokensReceived != null
          ? s.youGet(esc(idr(d.input.amountIdr)), esc(amount(d.input.tokensReceived)), esc(sym))
          : esc(s.youGetUnknown)}</p>
        <p class="meta">${esc(s.signals(d.risk.knownSignals, d.risk.totalSignals, d.risk.completeness))}</p>
      </div>
    </div>
  </div>

  <div class="grid">
    <section class="panel">
      <h3>${s.why}</h3><p class="hint">${s.whyHint}</p>
      <ul class="reasons">${d.risk.reasons.map((r) => `
        <li><span class="dot ${esc(r.status)}">${icons[r.status] || '?'}</span>
        <p>${esc(r.text[lang])}</p>
        <span class="pts ${r.points ? 'plus' : ''}">${r.points ? '+' + r.points : '0'}</span></li>`).join('')}
      </ul>
      <div class="actions">
        <button type="button" id="copy">${s.copy}</button>
        <button type="button" id="share" class="alt">${s.share}</button>
        ${links}
      </div>
    </section>

    <section class="panel">
      <h3>${s.facts}</h3><p class="hint">${s.factsHint}</p>
      <dl class="facts">
        ${fact(s.price, d.price.idr != null ? idr(d.price.idr) : s.unknown, [d.price.usd != null ? usd(d.price.usd) : null, priceNote].filter(Boolean).join(' · '))}
        ${fact(s.change, pct(d.price.change24hPct))}
        ${fact(s.listed, d.coingeckoListed === null ? s.unknown : d.coingeckoListed ? s.yes : s.no)}
        ${fact(s.liquidity, usd(d.onchain.liquidityUsd), d.onchain.topPool?.name ? d.onchain.topPool.name : '')}
        ${fact(s.volume, usd(d.onchain.volume24hUsd))}
        ${fact(s.poolAge, d.onchain.poolAgeDays == null ? s.unknown : `${Math.floor(d.onchain.poolAgeDays)} ${s.days}`)}
        ${fact(s.pools, d.onchain.poolCount ?? s.unknown)}
        ${fact(s.yourBuy, d.risk.tradePctOfLiquidity == null ? s.unknown : d.risk.tradePctOfLiquidity.toFixed(2) + '%', d.input.tradeUsd != null ? usd(d.input.tradeUsd) : '')}
        ${fact(s.mintAuth, auth(d.solana.mintAuthority), d.solana.mintAuthority || '')}
        ${fact(s.freezeAuth, auth(d.solana.freezeAuthority), d.solana.freezeAuthority || '')}
        ${fact(s.top10, d.solana.top10Pct == null ? s.unknown : d.solana.top10Pct.toFixed(1) + '%')}
        ${fact(s.supply, d.solana.supply == null ? s.unknown : amount(d.solana.supply), d.solana.decimals != null ? `${s.decimals}: ${d.solana.decimals}` : '')}
      </dl>
      <div class="sources"><b>${s.sources}</b> — ${s.checkedAt} ${esc(new Date(d.checkedAt).toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB'))}
        <ul>${Object.entries(d.sources).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join('')}</ul>
        <div style="margin-top:7px">${esc(d.attribution)}</div>
      </div>
    </section>
  </div>
  <p class="disclaimer">${esc(d.disclaimer[lang])}</p>`;
  $('#result').hidden = false;

  const summary = () => {
    const lines = [
      `CekDulu — ${name} (${sym})`,
      d.mint,
      `${s.riskScore}: ${d.risk.score}/100 — ${d.risk.verdictText[lang]}`,
      d.input.tokensReceived != null ? `${idr(d.input.amountIdr)} ≈ ${amount(d.input.tokensReceived)} ${sym}` : s.youGetUnknown,
      `${s.price}: ${d.price.idr != null ? idr(d.price.idr) : s.unknown} · ${s.liquidity}: ${usd(d.onchain.liquidityUsd)} · ${s.change}: ${pct(d.price.change24hPct)}`,
      ...d.risk.reasons.filter((r) => r.points > 0 || r.status === 'unknown').map((r) => `- ${r.text[lang]}`),
      `${s.checkedAt} ${d.checkedAt} · Data: CoinGecko / GeckoTerminal / Solana RPC`,
      location.href,
    ];
    return lines.join('\n');
  };
  $('#copy').onclick = async (e) => {
    await navigator.clipboard.writeText(summary()).catch(() => {});
    e.target.textContent = s.copied;
    setTimeout(() => { e.target.textContent = s.copy; }, 1800);
  };
  $('#share').onclick = async () => {
    if (navigator.share) await navigator.share({ title: 'CekDulu', text: summary(), url: location.href }).catch(() => {});
    else await navigator.clipboard.writeText(summary()).catch(() => {});
  };
}

/* ---- wiring ---- */
$('#go').addEventListener('click', run);
$('#mint').addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
$('#amount').addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
$('#amount').addEventListener('blur', (e) => {
  const n = parseAmount(e.target.value);
  if (n) e.target.value = new Intl.NumberFormat('id-ID').format(n);
});
$('#paste').addEventListener('click', async () => {
  try { $('#mint').value = (await navigator.clipboard.readText()).trim(); } catch { $('#mint').focus(); }
});
document.querySelectorAll('[data-mint]').forEach((b) => b.addEventListener('click', () => { $('#mint').value = b.dataset.mint; run(); }));
document.querySelectorAll('[data-amount]').forEach((b) => b.addEventListener('click', () => {
  $('#amount').value = new Intl.NumberFormat('id-ID').format(Number(b.dataset.amount));
  if ($('#mint').value.trim()) run();
}));
$('#lang-id').addEventListener('click', () => { lang = 'id'; applyLang(); });
$('#lang-en').addEventListener('click', () => { lang = 'en'; applyLang(); });

applyLang();
const q = new URLSearchParams(location.search);
if (q.get('lang') === 'en' || q.get('lang') === 'id') { lang = q.get('lang'); applyLang(); }
if (q.get('amount')) $('#amount').value = new Intl.NumberFormat('id-ID').format(Number(q.get('amount')) || 500000);
if (q.get('mint')) { $('#mint').value = q.get('mint'); run(); }
