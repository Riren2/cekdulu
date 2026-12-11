# CekDulu — demo video script (target 2:40, hard limit 3:00)

Record the real running app, real live data. No mock screens, no edited numbers.
Phone-width window for the opening, desktop for the reasoning panels.
Narration in English with Indonesian on screen (toggle to EN once, on camera).

| Time | On screen | Narration |
|---|---|---|
| 0:00–0:15 | A chat message with a token address (your own phone, no third-party names), then cut to CekDulu home on mobile | "In Indonesia, Solana tokens spread through WhatsApp and Telegram — as a contract address and a promise. The data to check it exists. It's just in English, in dollars, across three websites. This is CekDulu: check first." |
| 0:15–0:35 | Paste BONK mint, amount Rp500.000, tap **Cek token ini** | "Paste the mint, type what you'd actually spend — five hundred thousand Rupiah. No wallet, no sign-up, nothing to sign." |
| 0:35–1:00 | Verdict card lands: score, verdict, tokens received | "One verdict. A risk score out of a hundred, and the number beginners actually want: how many tokens your Rupiah buys. Price in Rupiah comes straight from the CoinGecko API." |
| 1:00–1:30 | Slow scroll through **Kenapa skornya segini?** | "And no black box. Every point is a sentence: listed on CoinGecko, DEX liquidity and pool age from GeckoTerminal, mint and freeze authority read directly from Solana. If a source rate-limits us, it says 'unknown' — we never invent a number." |
| 1:30–1:55 | Check USDC, Rp5.000.000; point at +15 / +10 authority lines | "Here's USDC. Healthy liquidity — but look: mint and freeze authority are still alive, plus fifteen, plus ten. Normal for a stablecoin, and CekDulu says exactly that. For a memecoin someone sent you, that's the warning that matters." |
| 1:55–2:15 | Raise the amount on a thin token you checked beforehand, or show trade-size line + numbers panel | "It also judges *your* size against the pool. Being able to buy is not the same as being able to sell — if your buy is a real percentage of all DEX liquidity, CekDulu tells you before the pool does." |
| 2:15–2:30 | Tap **Salin ringkasan**, paste into a chat; tap ID/EN toggle | "One tap copies a summary back into the group chat where the link came from. Indonesian first, English one tap away." |
| 2:30–2:40 | Footer attribution, then `node server.mjs` in a terminal | "CoinGecko and GeckoTerminal data, Solana RPC, zero dependencies — judges can run it with one command, no API key needed. Cek dulu, baru beli." |

## Recording checklist

- [ ] Pre-check every mint you will show, minutes before recording (live data moves; a 429 on camera is fine — it demonstrates the honest "unknown" — but know it's coming).
- [ ] If you show a thin/risky token, pick a real one you verified yourself and do not name-and-shame a small project; the point is the signals.
- [ ] Keep the CoinGecko/GeckoTerminal attribution visible in at least one shot.
- [ ] No wallet, no balances, no keys, no `.env` on screen.
- [ ] Export ≤ 3:00, 1080p, captions on (narration above is caption-ready).
