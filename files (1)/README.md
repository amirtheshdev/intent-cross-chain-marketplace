# Intent-Based Cross-Chain Solver Marketplace (Prototype)

## Run it
```
npm install
node server.js
```
Then open http://localhost:4000

## What's real vs simulated
- REAL: intent lifecycle state machine, weighted multi-solver auction/scoring engine,
  async competing bids, verification step, malicious-claim detection, failure handling,
  and collateral slashing logic.
- SIMULATED: actual chains/bridges/wallets (in-memory balances instead of real RPC calls).
  This is intentional — the judged problem is the marketplace + verification design,
  not bridge plumbing.

## Where to point judges (in server.js)
- `scoreBid()` — the weighted auction formula (40% output / 25% speed / 15% reliability / 10% liquidity / 10% fee)
- `attemptMaliciousClaim()` — how a lying solver gets caught by verification
- `settleFailure()` — collateral slashing on failure or malicious claim
- `solverStats` — Solver-Delta is deliberately set to 75% reliability so failure/slashing
  will visibly trigger during a live demo (others are 90-99% so most runs succeed)

## Demo script (2 minutes)
1. Submit an intent (e.g. 1 ETH Ethereum -> min 1800 USDC Polygon)
2. Point out live bids streaming in from 3-4 solvers with different tradeoffs
3. Point out the winner is picked by the transparent weighted score, not just lowest fee
4. Watch it move through FULFILLING -> VERIFYING -> SETTLED
5. Submit a few more intents until one hits Solver-Delta and fails — show the log:
   solver assigned -> failure/mismatch detected -> collateral slashed -> intent marked failed
   (in a full version this would re-enter the marketplace for another solver to pick up)
