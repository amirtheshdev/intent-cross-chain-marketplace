"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../data/db");
const settlement_1 = require("../services/settlement");
const crypto_1 = require("crypto");
const router = (0, express_1.Router)();
// Helper to calculate composite score (for reassignment)
function calculateScore(bidOutputAmount, bidFee, bidEstimatedTime, solverReputation) {
    return bidOutputAmount - bidFee - bidEstimatedTime * 0.1 + solverReputation * 0.05;
}
// POST /api/executions/:intentId/start
router.post('/:intentId/start', (req, res) => {
    const intent = db_1.db.intents.get(req.params.intentId);
    if (!intent) {
        return res.status(404).json({ error: 'Intent not found' });
    }
    if (intent.status !== 'SELECTED') {
        return res.status(400).json({ error: 'Intent must be in SELECTED status to start execution' });
    }
    if (!intent.selectedSolver || !intent.selectedBid) {
        return res.status(400).json({ error: 'Intent does not have a solver or bid selected' });
    }
    // Update intent status
    intent.status = 'EXECUTING';
    // Create new execution
    const execution = {
        id: (0, crypto_1.randomUUID)(),
        intentId: intent.id,
        solverId: intent.selectedSolver,
        inputLocked: true,
        outputDelivered: false,
        deliveredAmount: 0,
        status: 'EXECUTING',
        createdAt: Date.now(),
    };
    db_1.db.executions.set(execution.id, execution);
    // Escrow locks funds
    settlement_1.settlementService.lock(intent.id, intent.inputAmount, intent.inputAsset);
    console.log('[EXECUTION] Started');
    res.status(200).json(execution);
});
// POST /api/executions/:executionId/fulfill
router.post('/:executionId/fulfill', (req, res) => {
    const { actualDeliveredAmount } = req.body;
    if (typeof actualDeliveredAmount !== 'number') {
        return res.status(400).json({ error: 'Missing or invalid actualDeliveredAmount' });
    }
    const execution = db_1.db.executions.get(req.params.executionId);
    if (!execution) {
        return res.status(404).json({ error: 'Execution not found' });
    }
    if (execution.status !== 'EXECUTING') {
        return res.status(400).json({ error: 'Execution is not in EXECUTING state' });
    }
    const intent = db_1.db.intents.get(execution.intentId);
    if (!intent) {
        return res.status(404).json({ error: 'Associated intent not found' });
    }
    // Update execution details
    execution.deliveredAmount = actualDeliveredAmount;
    execution.outputDelivered = true;
    execution.status = 'VERIFYING';
    // Update intent status
    intent.status = 'VERIFYING';
    // Update settlement status
    settlement_1.settlementService.toVerifying(intent.id);
    console.log('[EXECUTION] Output delivered');
    res.status(200).json(execution);
});
// POST /api/executions/:executionId/verify
router.post('/:executionId/verify', (req, res) => {
    const execution = db_1.db.executions.get(req.params.executionId);
    if (!execution) {
        return res.status(404).json({ error: 'Execution not found' });
    }
    if (execution.status !== 'VERIFYING') {
        return res.status(400).json({ error: 'Execution must be in VERIFYING state' });
    }
    const intent = db_1.db.intents.get(execution.intentId);
    if (!intent) {
        return res.status(404).json({ error: 'Associated intent not found' });
    }
    const solver = db_1.db.solvers.get(execution.solverId);
    if (!solver) {
        return res.status(404).json({ error: 'Solver not found' });
    }
    // Compare actual deliveredAmount >= intent.minOutputAmount
    const success = execution.deliveredAmount >= intent.minOutputAmount;
    if (success) {
        // SUCCESS path
        execution.status = 'SUCCESS';
        intent.status = 'SETTLED';
        // Release settlement
        settlement_1.settlementService.release(intent.id);
        // Reward solver
        solver.reputation += 1;
        solver.successfulExecutions += 1;
        console.log('[VERIFICATION] Passed');
        res.status(200).json({
            verified: true,
            settlementStatus: 'RELEASED',
            penaltyInformation: null,
            solverReputation: solver.reputation,
            execution,
            intent,
            solver,
        });
    }
    else {
        // FAILURE path
        execution.status = 'FAILED';
        intent.status = 'FAILED';
        // Block settlement
        settlement_1.settlementService.fail(intent.id);
        settlement_1.settlementService.block(intent.id);
        // Penalize solver
        solver.reputation -= 10;
        solver.failedExecutions += 1;
        // Track that this solver failed this intent execution
        db_1.db.addFailedSolver(intent.id, solver.id);
        console.log('[VERIFICATION] Failed');
        console.log('[SOLVER] Reputation penalized');
        res.status(200).json({
            verified: false,
            settlementStatus: 'BLOCKED',
            penaltyInformation: {
                reputationSlashed: 10,
                failedExecutionsIncremented: 1,
            },
            solverReputation: solver.reputation,
            execution,
            intent,
            solver,
        });
    }
});
// POST /api/executions/:executionId/reassign
router.post('/:executionId/reassign', (req, res) => {
    const execution = db_1.db.executions.get(req.params.executionId);
    if (!execution) {
        return res.status(404).json({ error: 'Execution not found' });
    }
    if (execution.status !== 'FAILED') {
        return res.status(400).json({ error: 'Execution must have failed to be reassigned' });
    }
    const intent = db_1.db.intents.get(execution.intentId);
    if (!intent) {
        return res.status(404).json({ error: 'Associated intent not found' });
    }
    if (intent.status !== 'FAILED') {
        return res.status(400).json({ error: 'Associated intent must be in FAILED status' });
    }
    console.log('[REASSIGNMENT] Selecting next solver');
    // Find next valid bid for this intent
    const failedSolvers = db_1.db.getFailedSolvers(intent.id);
    const validBids = [];
    const allBids = db_1.db.getBids().filter(b => b.intentId === intent.id);
    for (const bid of allBids) {
        // Exclude currently failing winning bid
        if (bid.id === intent.selectedBid) {
            continue;
        }
        const solver = db_1.db.solvers.get(bid.solverId);
        if (!solver || !solver.active)
            continue;
        // Exclude solver if it failed this intent execution already
        if (failedSolvers.has(solver.id))
            continue;
        // Check if solver has enough liquidity
        const liquidity = solver.liquidity[intent.outputAsset] || 0;
        if (liquidity < bid.outputAmount)
            continue;
        // Recalculate score with current reputation
        bid.score = calculateScore(bid.outputAmount, bid.fee, bid.estimatedTime, solver.reputation);
        validBids.push(bid);
    }
    if (validBids.length === 0) {
        return res.status(400).json({
            error: 'No other eligible solvers/bids available for reassignment',
        });
    }
    // Sort and select the bid with the highest score
    validBids.sort((a, b) => b.score - a.score);
    const nextWinningBid = validBids[0];
    // Mark status of next bid as WINNER
    nextWinningBid.status = 'WINNER';
    // Mark the old selected bid as REJECTED
    const oldBid = db_1.db.bids.get(intent.selectedBid || '');
    if (oldBid) {
        oldBid.status = 'REJECTED';
    }
    // Update intent
    intent.selectedSolver = nextWinningBid.solverId;
    intent.selectedBid = nextWinningBid.id;
    intent.status = 'EXECUTING';
    // Create new execution
    const newExecution = {
        id: (0, crypto_1.randomUUID)(),
        intentId: intent.id,
        solverId: nextWinningBid.solverId,
        inputLocked: true,
        outputDelivered: false,
        deliveredAmount: 0,
        status: 'EXECUTING',
        createdAt: Date.now(),
    };
    db_1.db.executions.set(newExecution.id, newExecution);
    // Escrow locks funds again
    settlement_1.settlementService.lock(intent.id, intent.inputAmount, intent.inputAsset);
    console.log('[EXECUTION] Started');
    const prevSolverId = execution.solverId;
    const prevSolver = db_1.db.solvers.get(prevSolverId);
    const minRequired = intent.minOutputAmount;
    const actualDelivered = execution.deliveredAmount;
    const failedReason = `Delivered amount (${actualDelivered}) was less than minimum required amount (${minRequired})`;
    res.status(200).json({
        previousSolver: prevSolver || { id: prevSolverId },
        failedReason,
        newSolver: db_1.db.solvers.get(nextWinningBid.solverId),
        newExecution,
        newBid: nextWinningBid,
    });
});
exports.default = router;
