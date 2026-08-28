"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../data/db");
const crypto_1 = require("crypto");
const router = (0, express_1.Router)();
// POST /api/intents
router.post('/', (req, res) => {
    const { user, sourceChain, destinationChain, inputAsset, inputAmount, outputAsset, minOutputAmount, deadline, } = req.body;
    // Validation
    if (!user ||
        !sourceChain ||
        !destinationChain ||
        !inputAsset ||
        typeof inputAmount !== 'number' ||
        !outputAsset ||
        typeof minOutputAmount !== 'number' ||
        typeof deadline !== 'number') {
        return res.status(400).json({ error: 'Missing or invalid parameters' });
    }
    const intent = {
        id: (0, crypto_1.randomUUID)(),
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
    db_1.db.intents.set(intent.id, intent);
    console.log('[INTENT] Created');
    res.status(201).json(intent);
});
// GET /api/intents
router.get('/', (req, res) => {
    res.json(db_1.db.getIntents());
});
// GET /api/intents/:id
router.get('/:id', (req, res) => {
    const intent = db_1.db.intents.get(req.params.id);
    if (!intent) {
        return res.status(404).json({ error: 'Intent not found' });
    }
    // Get related bids
    const bids = db_1.db.getBids().filter(b => b.intentId === intent.id);
    // Get selected solver details
    const selectedSolver = intent.selectedSolver ? db_1.db.solvers.get(intent.selectedSolver) : null;
    // Get execution details (latest execution)
    const execution = db_1.db.getExecutions().filter(e => e.intentId === intent.id).pop() || null;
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
exports.default = router;
