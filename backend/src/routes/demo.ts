import { Router, Request, Response } from 'express';
import { db } from '../data/db';
import { settlementService } from '../services/settlement';
import { Intent, Solver, Bid } from '../models/types';
import { randomUUID } from 'crypto';

const router = Router();

// GET /health
router.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// POST /api/demo/reset
router.post('/api/demo/reset', (req: Request, res: Response) => {
  // Clear database and settlements
  db.reset();
  settlementService.reset();

  // Create intent
  const intentId = 'demo-intent-123';
  const intent: Intent = {
    id: intentId,
    user: 'user-demo',
    sourceChain: 'Ethereum',
    destinationChain: 'Polygon',
    inputAsset: 'USDC',
    inputAmount: 2000,
    outputAsset: 'USDC',
    minOutputAmount: 1980,
    deadline: Date.now() + 3600000, // 1 hour from now
    status: 'OPEN',
    selectedSolver: null,
    selectedBid: null,
    createdAt: Date.now(),
  };

  db.intents.set(intent.id, intent);
  console.log('[INTENT] Created');

  // Create Solvers
  const solvers: Solver[] = [
    {
      id: 'alpha-solver',
      name: 'Alpha Solver',
      supportedChains: ['Ethereum', 'Polygon'],
      liquidity: { USDC: 10000 },
      reputation: 95,
      successfulExecutions: 0,
      failedExecutions: 0,
      active: true,
    },
    {
      id: 'beta-solver',
      name: 'Beta Solver',
      supportedChains: ['Ethereum', 'Polygon'],
      liquidity: { USDC: 15000 },
      reputation: 98,
      successfulExecutions: 0,
      failedExecutions: 0,
      active: true,
    },
    {
      id: 'gamma-solver',
      name: 'Gamma Solver',
      supportedChains: ['Ethereum', 'Polygon'],
      liquidity: { USDC: 8000 },
      reputation: 90,
      successfulExecutions: 0,
      failedExecutions: 0,
      active: true,
    },
  ];

  for (const s of solvers) {
    db.solvers.set(s.id, s);
  }

  // Create Bids
  // Formula: outputAmount - fee - estimatedTime * 0.1 + reputation * 0.05
  const bids: Bid[] = [
    {
      id: 'alpha-bid',
      intentId,
      solverId: 'alpha-solver',
      outputAmount: 1990,
      fee: 4,
      estimatedTime: 60,
      score: 1990 - 4 - 60 * 0.1 + 95 * 0.05, // 1984.75
      status: 'PENDING',
    },
    {
      id: 'beta-bid',
      intentId,
      solverId: 'beta-solver',
      outputAmount: 1996,
      fee: 5,
      estimatedTime: 45,
      score: 1996 - 5 - 45 * 0.1 + 98 * 0.05, // 1991.4
      status: 'PENDING',
    },
    {
      id: 'gamma-bid',
      intentId,
      solverId: 'gamma-solver',
      outputAmount: 1985,
      fee: 2,
      estimatedTime: 90,
      score: 1985 - 2 - 90 * 0.1 + 90 * 0.05, // 1978.5
      status: 'PENDING',
    },
  ];

  for (const b of bids) {
    db.bids.set(b.id, b);
  }

  res.status(200).json({
    message: 'Demo state initialized successfully',
    intents: [intent],
    solvers,
    bids,
  });
});

export default router;
