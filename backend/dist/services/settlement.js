"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.settlementService = void 0;
class SettlementService {
    settlements = new Map();
    reset() {
        this.settlements.clear();
    }
    getSettlement(intentId) {
        return this.settlements.get(intentId);
    }
    lock(intentId, amount, asset) {
        const settlement = {
            intentId,
            status: 'LOCKED',
            lockedAmount: amount,
            lockedAsset: asset,
        };
        this.settlements.set(intentId, settlement);
        // Log as per requirements
        // [EXECUTION] Started (handled in execution service/router, but let's keep track of escrow log)
        return settlement;
    }
    toVerifying(intentId) {
        const settlement = this.settlements.get(intentId);
        if (!settlement) {
            throw new Error(`No settlement found for intent ${intentId}`);
        }
        if (settlement.status !== 'LOCKED') {
            throw new Error(`Cannot transition settlement to VERIFYING: current status is ${settlement.status}`);
        }
        settlement.status = 'VERIFYING';
        return settlement;
    }
    release(intentId) {
        const settlement = this.settlements.get(intentId);
        if (!settlement) {
            throw new Error(`No settlement found for intent ${intentId}`);
        }
        if (settlement.status !== 'VERIFYING') {
            throw new Error(`Cannot release settlement: current status is ${settlement.status}, expected VERIFYING`);
        }
        settlement.status = 'RELEASED';
        console.log('[SETTLEMENT] Released');
        return settlement;
    }
    fail(intentId) {
        const settlement = this.settlements.get(intentId);
        if (!settlement) {
            throw new Error(`No settlement found for intent ${intentId}`);
        }
        if (settlement.status !== 'VERIFYING') {
            throw new Error(`Cannot fail settlement: current status is ${settlement.status}, expected VERIFYING`);
        }
        settlement.status = 'FAILED';
        return settlement;
    }
    block(intentId) {
        const settlement = this.settlements.get(intentId);
        if (!settlement) {
            throw new Error(`No settlement found for intent ${intentId}`);
        }
        if (settlement.status !== 'FAILED') {
            throw new Error(`Cannot block settlement: current status is ${settlement.status}, expected FAILED`);
        }
        settlement.status = 'BLOCKED';
        console.log('[SETTLEMENT] Blocked');
        return settlement;
    }
}
exports.settlementService = new SettlementService();
