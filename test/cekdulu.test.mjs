import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMint, validateAmountIdr, base58Decode, scoreToken } from '../lib/cekdulu.mjs';

const SOL = 'So11111111111111111111111111111111111111112';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

test('accepts real Solana mints', () => {
  for (const m of [SOL, USDC, BONK]) assert.equal(validateMint(m).ok, true, m);
  assert.equal(validateMint(`  ${BONK}  `).mint, BONK);
  assert.equal(base58Decode(BONK).length, 32);
});

test('rejects junk, EVM addresses and bad base58', () => {
  assert.equal(validateMint('').ok, false);
  assert.equal(validateMint('0xC996A35D6dA945519eF5d3572C5A8cdc845AE842').ok, false);
  assert.equal(validateMint('O'.repeat(40)).ok, false); // 'O' is not base58
  assert.equal(validateMint('l'.repeat(40)).ok, false);
  assert.equal(validateMint(BONK + 'extra').ok, false);
  assert.equal(validateMint(null).ok, false);
});

test('parses Rupiah the way Indonesians type it', () => {
  assert.equal(validateAmountIdr('500.000').amountIdr, 500000);
  assert.equal(validateAmountIdr('Rp1.000.000').amountIdr, 1000000);
  assert.equal(validateAmountIdr('500000').amountIdr, 500000);
  assert.equal(validateAmountIdr(250000).amountIdr, 250000);
  assert.equal(validateAmountIdr('0').ok, false);
  assert.equal(validateAmountIdr('-5').ok, false);
  assert.equal(validateAmountIdr('abc').ok, false);
  assert.equal(validateAmountIdr('99999999999999').ok, false);
});

const healthy = {
  coingeckoListed: true, liquidityUsd: 5_000_000, volume24hUsd: 2_000_000,
  poolAgeDays: 400, mintAuthority: null, freezeAuthority: null,
  top10Pct: 20, change24hPct: 2, tradeUsd: 30, hasPrice: true,
};

test('a healthy listed token scores 0 and is relatively OK', () => {
  const r = scoreToken(healthy);
  assert.equal(r.score, 0);
  assert.equal(r.verdict, 'relatively_ok');
  assert.equal(r.completeness, 100);
  assert.ok(r.reasons.every((x) => x.text.id && x.text.en));
});

test('a brand-new unlisted thin token with live authorities is high risk', () => {
  const r = scoreToken({
    coingeckoListed: false, liquidityUsd: 3_000, volume24hUsd: 200,
    poolAgeDays: 0.2, mintAuthority: 'SomeAuthority', freezeAuthority: 'SomeAuthority',
    top10Pct: 88, change24hPct: 240, tradeUsd: 500, hasPrice: true,
  });
  assert.equal(r.score, 100); // capped, raw sum is higher
  assert.equal(r.verdict, 'high_risk');
  assert.ok(r.reasons.filter((x) => x.points > 0).length >= 8);
});

test('score equals the sum of the reasons shown (no black box)', () => {
  const r = scoreToken({ ...healthy, liquidityUsd: 100_000, mintAuthority: 'X', change24hPct: -30 });
  assert.equal(r.score, Math.min(100, r.reasons.reduce((s, x) => s + x.points, 0)));
  assert.equal(r.reasons.find((x) => x.id === 'mint_authority').points, 15);
});

test('unknowns add no points, are labelled unknown, and cut completeness', () => {
  const r = scoreToken({
    coingeckoListed: null, liquidityUsd: null, volume24hUsd: null, poolAgeDays: null,
    mintAuthority: undefined, freezeAuthority: undefined, top10Pct: null,
    change24hPct: null, tradeUsd: null, hasPrice: false,
  });
  assert.equal(r.score, 0);
  assert.equal(r.completeness, 0);
  assert.equal(r.verdict, 'insufficient'); // 0 risk points must NOT read as "safe"
  assert.ok(r.reasons.every((x) => x.status === 'unknown'));
});

test('a rate-limited holder check alone does not fake a verdict', () => {
  const r = scoreToken({ ...healthy, top10Pct: null });
  assert.equal(r.knownSignals, 7);
  assert.equal(r.reasons.find((x) => x.id === 'concentration').status, 'unknown');
  assert.equal(r.verdict, 'relatively_ok');
});

test('trade size is judged against liquidity, not in isolation', () => {
  const small = scoreToken({ ...healthy, liquidityUsd: 20_000, tradeUsd: 10 });
  const big = scoreToken({ ...healthy, liquidityUsd: 20_000, tradeUsd: 2_000 });
  assert.equal(small.reasons.find((x) => x.id === 'trade_size').points, 0);
  assert.equal(big.reasons.find((x) => x.id === 'trade_size').points, 15);
  assert.equal(Math.round(big.tradePctOfLiquidity), 10);
});

test('stablecoin-style freeze authority is a warning, not a death sentence', () => {
  const r = scoreToken({ ...healthy, freezeAuthority: 'CircleAuthority', mintAuthority: 'CircleAuthority' });
  assert.equal(r.score, 25);
  assert.equal(r.verdict, 'relatively_ok'); // reasons still shown with +15/+10
  assert.ok(r.reasons.some((x) => x.id === 'freeze_authority' && x.points === 10));
});
