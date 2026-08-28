import { Router, Request, Response } from 'express';
import { db } from '../data/db';
import { Intent } from '../models/types';
import { randomUUID } from 'crypto';

const router = Router();

// POST /api/intents
router.post('/', (req: Request, res: Response) => {
  const {
    user,
    sourceChain,
    destinationChain,
    inputAsset,
    inputAmount,
    outputAsset,
    minOutputAmount,
    deadline,
  } = req.body;

  // Validation
  if (
    !user ||
    !sourceChain ||
    !destinationChain ||
    !inputAsset ||
    typeof inputAmount !== 'number' ||
    !outputAsset ||
    typeof minOutputAmount !== 'number' ||
    typeof deadline !== 'number'
  ) {
    return res.status(400).json({ error: 'Missing or invalid parameters' });
  }

  const intent: Intent = {
    id: randomUUID(),
    user,
    sourceChain,
    destinationChain,
    inputAsset,
    inputAmount,
    outputAsset,
    minOutputAmount,
    deadline,
    status: 'OPEN',
    selectedSolver: null,
    selectedBid: null,
    createdAt: Date.now(),
  };

  db.intents.set(intent.id, intent);
  console.log('[INTENT] Created');

  res.status(201).json(intent);
});

// GET /api/intents
router.get('/', (req: Request, res: Response) => {
  res.json(db.getIntents());
});

// GET /api/intents/:id
router.get('/:id', (req: Request, res: Response) => {
  const intent = db.intents.get(req.params.id);
  if (!intent) {
    return res.status(404).json({ error: 'Intent not found' });
  }

  // Get related bids
  const bids = db.getBids().filter(b => b.intentId === intent.id);

  // Get selected solver details
  const selectedSolver = intent.selectedSolver ? db.solvers.get(intent.selectedSolver) : null;

  // Get execution details (latest execution)
  const execution = db.getExecutions().filter(e => e.intentId === intent.id).pop() || null;

  // Get settlement state
  const settlement = require('../services/settlement').settlementService.getSettlement(intent.id) || null;

  res.json({
    intent,
    bids,
    selectedSolver,
    execution,
    settlement,
  });
});

export default router;
