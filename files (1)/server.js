/**
 * Intent-Based Cross-Chain Solver Marketplace — Backend
 * Fully simulated chains + solvers, real marketplace/auction/verification/failure logic.
 */
const express = require("express");
const cors = require("cors");
const { randomUUID } = require("crypto");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

// ---------- In-memory "chain" state (simulated balances) ----------
const chains = {
  Ethereum: { ETH: 10, USDC: 5000 },
  Polygon: { ETH: 2, USDC: 20000 },
  Arbitrum: { ETH: 5, USDC: 15000 },
};

// ---------- Solver registry (simulated competing solvers) ----------
const SOLVER_NAMES = ["Solver-Alpha", "Solver-Beta", "Solver-Gamma", "Solver-Delta"];
const solverStats = {
  "Solver-Alpha": { collateral: 50000, slashed: 0, completed: 0, reliability: 0.97 },
  "Solver-Beta": { collateral: 30000, slashed: 0, completed: 0, reliability: 0.9 },
  "Solver-Gamma": { collateral: 80000, slashed: 0, completed: 0, reliability: 0.99 },
  "Solver-Delta": { collateral: 15000, slashed: 0, completed: 0, reliability: 0.75 }, // flaky on purpose
};

// ---------- Intents store ----------
/**
 * Intent lifecycle:
 * CREATED -> BIDDING -> SOLVER_ASSIGNED -> FULFILLING -> VERIFYING -> SETTLED | FAILED
 */
const intents = {};

function log(intent, message) {
  intent.log.push({ t: Date.now(), message });
}

function scoreBid(bid, intent) {
  // Weighted scoring as per spec: 40% output, 25% speed, 15% reliability, 10% liquidity, 10% fee
  const outputScore = (bid.outputAmount - intent.minimumReceived) / (intent.minimumReceived * 0.05 || 1);
  const speedScore = 1 - bid.etaSeconds / 480; // faster is better, normalize against 8min worst case
  const reliabilityScore = bid.reliability;
  const liquidityScore = Math.min(bid.availableLiquidity / (intent.amount * 2), 1);
  const feeScore = 1 - bid.feeUsd / 10;

  const total =
    0.4 * clamp01(outputScore) +
    0.25 * clamp01(speedScore) +
    0.15 * clamp01(reliabilityScore) +
    0.1 * clamp01(liquidityScore) +
    0.1 * clamp01(feeScore);

  return Number(total.toFixed(4));
}
function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function generateBid(solverName, intent) {
  const stats = solverStats[solverName];
  // Randomized but bounded around a "fair market" output
  const baseOut = intent.minimumReceived;
  const slippageEdge = Math.random() * 0.015; // up to 1.5% better than min
  const outputAmount = Number((baseOut * (1 + slippageEdge)).toFixed(2));
  const etaSeconds = Math.round(45 + Math.random() * 400);
  const feeUsd = Number((1 + Math.random() * 8).toFixed(2));
  const availableLiquidity = Number((intent.amount * (1 + Math.random() * 3)).toFixed(2));

  return {
    id: randomUUID(),
    solver: solverName,
    outputAmount,
    etaSeconds,
    feeUsd,
    availableLiquidity,
    reliability: stats.reliability,
    collateral: stats.collateral,
  };
}

// ---------- Core flow ----------
app.post("/api/intent", (req, res) => {
  const { fromChain, toChain, inputAsset, outputAsset, amount, minimumReceived, maxTimeSeconds } = req.body;

  if (!chains[fromChain] || !chains[toChain]) {
    return res.status(400).json({ error: "Unknown chain" });
  }

  const intent = {
    id: randomUUID(),
    fromChain,
    toChain,
    inputAsset,
    outputAsset,
    amount: Number(amount),
    minimumReceived: Number(minimumReceived),
    maxTimeSeconds: Number(maxTimeSeconds) || 300,
    status: "CREATED",
    bids: [],
    winningBid: null,
    createdAt: Date.now(),
    log: [],
  };
  log(intent, `Intent created: ${amount} ${inputAsset} (${fromChain}) → min ${minimumReceived} ${outputAsset} (${toChain})`);
  intents[intent.id] = intent;

  // Move to bidding, simulate solvers discovering + bidding asynchronously
  intent.status = "BIDDING";
  log(intent, "Broadcasting intent to solver network...");

  const biddingSolvers = SOLVER_NAMES.filter(() => Math.random() > 0.1); // most solvers see it
  biddingSolvers.forEach((solverName) => {
    const delay = 300 + Math.random() * 1800; // solvers respond over ~0.3-2.1s
    setTimeout(() => {
      if (intent.status !== "BIDDING") return; // auction may have closed
      const bid = generateBid(solverName, intent);
      bid.score = scoreBid(bid, intent);
      intent.bids.push(bid);
      log(intent, `Bid received from ${solverName}: ${bid.outputAmount} ${outputAsset}, ETA ${bid.etaSeconds}s, fee $${bid.feeUsd} (score ${bid.score})`);
    }, delay);
  });

  // Close auction after 3.5s and select winner
  setTimeout(() => {
    closeAuctionAndAssign(intent.id);
  }, 3500);

  res.json(intent);
});

function closeAuctionAndAssign(intentId) {
  const intent = intents[intentId];
  if (!intent || intent.bids.length === 0) {
    if (intent) {
      intent.status = "FAILED";
      log(intent, "No solver bids received — intent returned to marketplace / failed.");
    }
    return;
  }
  intent.bids.sort((a, b) => b.score - a.score);
  intent.winningBid = intent.bids[0];
  intent.status = "SOLVER_ASSIGNED";
  log(intent, `Auction closed. Winner: ${intent.winningBid.solver} (score ${intent.winningBid.score}). Escrow locked for ${intent.amount} ${intent.inputAsset}.`);

  // Move to fulfilling
  setTimeout(() => beginFulfillment(intentId), 500);
}

function beginFulfillment(intentId) {
  const intent = intents[intentId];
  if (!intent) return;
  intent.status = "FULFILLING";
  log(intent, `${intent.winningBid.solver} is executing cross-chain fulfillment...`);

  const stats = solverStats[intent.winningBid.solver];
  const willSucceed = Math.random() < stats.reliability;
  const executionTime = Math.min(intent.winningBid.etaSeconds * 10, 4000); // sped up for demo

  setTimeout(() => {
    if (willSucceed) {
      settleSuccess(intentId);
    } else {
      // Randomly choose failure mode: disappear vs lie about delivery
      const lied = Math.random() < 0.5;
      if (lied) {
        attemptMaliciousClaim(intentId);
      } else {
        settleFailure(intentId, "Solver failed to deliver (liquidity/network issue). Collateral slashed. Intent returned to marketplace.");
      }
    }
  }, executionTime);
}

function attemptMaliciousClaim(intentId) {
  const intent = intents[intentId];
  intent.status = "VERIFYING";
  log(intent, `${intent.winningBid.solver} claims fulfillment complete. Running on-chain verification...`);

  setTimeout(() => {
    // Verification catches the lie
    const claimedAmount = intent.winningBid.outputAmount;
    const actualAmount = Number((claimedAmount * (0.7 + Math.random() * 0.15)).toFixed(2)); // under-delivered
    log(intent, `Verification MISMATCH: claimed ${claimedAmount} ${intent.outputAsset}, actual balance delta on ${intent.toChain} = ${actualAmount}.`);
    settleFailure(intentId, `Malicious/incorrect claim detected by verification layer. ${intent.winningBid.solver} slashed, payment withheld, intent re-queued.`);
  }, 1200);
}

function settleSuccess(intentId) {
  const intent = intents[intentId];
  intent.status = "VERIFYING";
  log(intent, `Fulfillment complete. Verifying receipt on ${intent.toChain} (simulated oracle/state-proof check)...`);

  setTimeout(() => {
    // simulate chain balance update
    chains[intent.toChain][intent.outputAsset] -= intent.winningBid.outputAmount;
    chains[intent.fromChain][intent.inputAsset] += intent.amount;

    solverStats[intent.winningBid.solver].completed += 1;
    intent.status = "SETTLED";
    log(intent, `Verification PASSED. ${intent.winningBid.outputAmount} ${intent.outputAsset} confirmed on ${intent.toChain}. Payment + fee released to ${intent.winningBid.solver}.`);
  }, 1000);
}

function settleFailure(intentId, reason) {
  const intent = intents[intentId];
  const solver = intent.winningBid?.solver;
  if (solver) {
    const slashAmount = Math.round(solverStats[solver].collateral * 0.1);
    solverStats[solver].collateral -= slashAmount;
    solverStats[solver].slashed += slashAmount;
  }
  intent.status = "FAILED";
  log(intent, reason);
}

app.get("/api/intent/:id", (req, res) => {
  const intent = intents[req.params.id];
  if (!intent) return res.status(404).json({ error: "not found" });
  res.json(intent);
});

app.get("/api/intents", (req, res) => {
  res.json(Object.values(intents).sort((a, b) => b.createdAt - a.createdAt));
});

app.get("/api/solvers", (req, res) => {
  res.json(solverStats);
});

app.get("/api/chains", (req, res) => {
  res.json(chains);
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Intent marketplace backend running on :${PORT}`));
