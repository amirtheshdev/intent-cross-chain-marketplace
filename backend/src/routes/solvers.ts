import { Router, Request, Response } from 'express';
import { db } from '../data/db';
import { Solver, Bid, Intent } from '../models/types';
import { randomUUID } from 'crypto';

const router = Router();

// Helper to determine if a solver is eligible for an intent
function isSolverEligible(solver: Solver, intent: Intent): boolean {
  if (!solver.active) return false;

  // Check if supports source and destination chains
  const supportsSource = solver.supportedChains.includes(intent.sourceChain);
  const supportsDest = solver.supportedChains.includes(intent.destinationChain);
  if (!supportsSource || !supportsDest) return false;

  // Check if has enough liquidity for output asset
  const liquidity = solver.liquidity[intent.outputAsset] || 0;
  if (liquidity < intent.minOutputAmount) return false;

  // Check if has not already failed the current execution
  const failedSolvers = db.getFailedSolvers(intent.id);
  if (failedSolvers.has(solver.id)) return false;

  return true;
}

// Helper to calculate composite score
function calculateScore(bidOutputAmount: number, bidFee: number, bidEstimatedTime: number, solverReputation: number): number {
  // score = outputAmount - fee - estimatedTime * 0.1 + reputation * 0.05
  return bidOutputAmount - bidFee - bidEstimatedTime * 0.1 + solverReputation * 0.05;
}

// POST /api/solvers
router.post('/', (req: Request, res: Response) => {
  const { id, name, supportedChains, liquidity, reputation, active } = req.body;

  if (!id || !name || !Array.isArray(supportedChains) || !liquidity || typeof reputation !== 'number') {
    return res.status(400).json({ error: 'Missing or invalid parameters' });
  }

  const solver: Solver = {
    id,
    name,
    supportedChains,
    liquidity,
    reputation,
    successfulExecutions: req.body.successfulExecutions || 0,
    failedExecutions: req.body.failedExecutions || 0,
    active: active !== undefined ? active : true,
  };

  db.solvers.set(solver.id, solver);
  res.status(201).json(solver);
});

// GET /api/solvers
router.get('/', (req: Request, res: Response) => {
  res.json(db.getSolvers());
});

// GET /api/solvers/eligible/:intentId
router.get('/eligible/:intentId', (req: Request, res: Response) => {
  const intent = db.intents.get(req.params.intentId);
  if (!intent) {
    return res.status(404).json({ error: 'Intent not found' });
  }

  const eligibleSolvers = db.getSolvers().filter(s => isSolverEligible(s, intent));
  console.log('[DISCOVERY] Eligible solvers found');
  res.json(eligibleSolvers);
});

// POST /api/solvers/bid
router.post('/bid', (req: Request, res: Response) => {
  const { intentId, solverId, outputAmount, fee, estimatedTime } = req.body;

  if (!intentId || !solverId || typeof outputAmount !== 'number' || typeof fee !== 'number' || typeof estimatedTime !== 'number') {
    return res.status(400).json({ error: 'Missing or invalid parameters' });
  }

  // Bid Validation:
  // 1. Reject unknown intent
  const intent = db.intents.get(intentId);
  if (!intent) {
    return res.status(400).json({ error: 'Unknown intent' });
  }

  // 2. Reject unknown solver
  const solver = db.solvers.get(solverId);
  if (!solver) {
    return res.status(400).json({ error: 'Unknown solver' });
  }

  // 3. Reject inactive solver
  if (!solver.active) {
    return res.status(400).json({ error: 'Inactive solver' });
  }

  // 4. Reject ineligible solver (chains, failed status, etc.)
  if (!isSolverEligible(solver, intent)) {
    return res.status(400).json({ error: 'Ineligible solver' });
  }

  // 5. Reject insufficient liquidity (for bid amount specifically)
  const liquidity = solver.liquidity[intent.outputAsset] || 0;
  if (liquidity < outputAmount) {
    return res.status(400).json({ error: 'Insufficient liquidity' });
  }

  // 6. Reject output below minOutputAmount
  if (outputAmount < intent.minOutputAmount) {
    return res.status(400).json({ error: 'Output below minOutputAmount' });
  }

  // 7. Reject expired intent
  if (Date.now() > intent.deadline) {
    return res.status(400).json({ error: 'Expired intent' });
  }

  // Calculate score
  const score = calculateScore(outputAmount, fee, estimatedTime, solver.reputation);

  const bid: Bid = {
    id: randomUUID(),
    intentId,
    solverId,
    outputAmount,
    fee,
    estimatedTime,
    score,
    status: 'PENDING',
  };

  db.bids.set(bid.id, bid);
  console.log('[AUCTION] Bid received');

  res.status(201).json(bid);
});

// GET /api/solvers/intent/:intentId
router.get('/intent/:intentId', (req: Request, res: Response) => {
  const bids = db.getBids().filter(b => b.intentId === req.params.intentId);
  res.json(bids);
});

// POST /api/solvers/auction/:intentId
router.post('/auction/:intentId', (req: Request, res: Response) => {
  const intent = db.intents.get(req.params.intentId);
  if (!intent) {
    return res.status(404).json({ error: 'Intent not found' });
  }

  if (intent.status !== 'OPEN' && intent.status !== 'AUCTION' && intent.status !== 'FAILED') {
    return res.status(400).json({ error: 'Intent is not open for auction' });
  }

  // Transition intent to AUCTION
  intent.status = 'AUCTION';

  // Get all pending bids for the intent
  const pendingBids = db.getBids().filter(b => b.intentId === intent.id && b.status === 'PENDING');
  if (pendingBids.length === 0) {
    intent.status = 'FAILED';
    return res.status(400).json({ error: 'No bids available to auction' });
  }

  // Recalculate scores using latest solver reputations
  for (const bid of pendingBids) {
    const solver = db.solvers.get(bid.solverId);
    if (solver) {
      bid.score = calculateScore(bid.outputAmount, bid.fee, bid.estimatedTime, solver.reputation);
    }
  }

  // Sort and pick highest score
  pendingBids.sort((a, b) => b.score - a.score);
  const winningBid = pendingBids[0];

  // Mark status
  winningBid.status = 'WINNER';
  for (let i = 1; i < pendingBids.length; i++) {
    pendingBids[i].status = 'REJECTED';
  }

  // Update intent
  intent.selectedSolver = winningBid.solverId;
  intent.selectedBid = winningBid.id;
  intent.status = 'SELECTED';

  const winnerSolver = db.solvers.get(winningBid.solverId);
  const selectionReason = `Solver '${winnerSolver?.name || winningBid.solverId}' selected because it achieved the highest composite score of ${winningBid.score.toFixed(4)} based on outputAmount (${winningBid.outputAmount}), fee (${winningBid.fee}), estimatedTime (${winningBid.estimatedTime}s), and reputation (${winnerSolver?.reputation || 0}).`;

  res.json({
    bids: db.getBids().filter(b => b.intentId === intent.id),
    winner: winningBid,
    intent,
    selectionReason,
  });
});

export default router;
