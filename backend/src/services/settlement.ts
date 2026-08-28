import { Settlement, SettlementStatus } from '../models/types';

class SettlementService {
  private settlements = new Map<string, Settlement>();

  public reset() {
    this.settlements.clear();
  }

  public getSettlement(intentId: string): Settlement | undefined {
    return this.settlements.get(intentId);
  }

  public lock(intentId: string, amount: number, asset: string): Settlement {
    const settlement: Settlement = {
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

  public toVerifying(intentId: string): Settlement {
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

  public release(intentId: string): Settlement {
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

  public fail(intentId: string): Settlement {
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

  public block(intentId: string): Settlement {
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

export const settlementService = new SettlementService();
