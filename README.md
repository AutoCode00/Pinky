# Pinky

Pinky promises for grown-ups. Say it, make it clear, link pinkies with a friend on BOT Chain, and look back on the ones you kept.

| | |
|---|---|
| Live site | _add after publishing_ |
| PinkyPromise on BOT Chain mainnet (677) | _not deployed yet: `npm run deploy` prints the address_ |
| Explorer | https://scan.botchain.ai |

## How it works

1. Write a promise. Choose **just between us** (default) or **public**.
2. Make it keepable: the helper suggests one clearer version (what, by when, how you'll both know). Edit it, or keep your own words.
3. Pick one of six tiles and offer your pinky. You get a link for your friend.
4. Your friend links pinkies. From the day on, each of you says how it went; it settles when you agree.

Without a deployed contract the app runs in **practice mode**, with the same rules kept in the browser. Once it is live, add `?practice` to any address for the same thing.

## Run it

```sh
npm install
npm run compile     # solc 0.8.24, evmVersion paris
npm run dev         # http://localhost:5173
npm test            # contract, dates, private links
npm run e2e         # two browsers against a local chain (needs Playwright + Chromium)
```

## Go live

**1. Contract.** Try the testnet first ([faucet](https://faucet.botchain.ai/basic)):

```sh
npm run deploy testnet
npm run deploy            # mainnet, about 0.06 BOT in gas
```

This opens a local page that deploys from your own MetaMask; no private key is ever typed or stored. The address is saved in `src/config.js`. Prefer Remix? Compile `contracts/PinkyPromise.sol` with 0.8.24, optimizer 200 runs, EVM version `paris`, and paste the address into `src/config.js`. For explorer verification use `contracts/verify-input.json`.

To run the site against the testnet: `VITE_NETWORK=testnet npm run dev`.

**2. Helper.**

```sh
cd worker && npm install
npx wrangler secret put ANTHROPIC_API_KEY
# set ALLOWED_ORIGINS in wrangler.toml to your site, e.g. "https://pinky.example"
npm run deploy
```

Set a monthly spend limit on that API key. The model is `MODEL` in `wrangler.toml`. The Worker logs nothing and allows 10 requests a minute per visitor.

**3. Site.** Push to GitHub, choose *Settings → Pages → Source: GitHub Actions*, and add a repository variable `HELPER_URL` with the Worker's address. A custom domain set in Pages is picked up on the next run.

## The contract, and where it differs from the first spec

`offer`, `link`, `withdraw`, `answer`, `move`, `get`, `promisesOf` and `total` work as specified. These were added or tightened:

- **Open offers are locked to the link.** With plain `link`, any stranger watching the chain could accept an open offer first, and it can't be undone. `offerWithInvite` / `linkWithInvite` tie it to a one-time key inside the link, signed for the friend's own wallet so it can't be copied from the mempool. The app always uses this for open offers.
- **"Moved" always has a date.** `answer(Moved)` is refused; `move` proposes a date and the other person confirms the same one. The promise then goes on with its fold until it is kept or let go.
- **No public reply on a private promise.** A reply line is stored in clear text, so the contract refuses it in "just between us" mode.
- **Late links are refused**, and there are two friendly counters, `linkedTotal` and `keptTotal`, for the footer. Nothing counts what was let go.

## What is private, honestly

"Just between us" keeps the words off the chain and off every server: they travel after the `#` in the link and stay in both browsers. The date, both wallet addresses and the answers are still public. Whoever holds the link can read it. If both people lose it, the words are gone.

## Layout

```
contracts/   PinkyPromise.sol, ABI, bytecode, verification input
src/         the site and the app (Preact, GSAP, ethers v6)
worker/      the AI helper (Cloudflare Worker, Anthropic SDK)
test/        contract, library and end-to-end tests
```

Photos are CC0, credited in `public/photos/CREDITS.md`. Fonts: Newsreader and Instrument Sans (SIL OFL).
