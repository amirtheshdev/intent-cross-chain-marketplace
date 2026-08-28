import { Intent, Solver, Bid, Execution } from '../models/types';

class InMemoryDatabase {
  public intents = new Map<string, Intent>();
  public solvers = new Map<string, Solver>();
  public bids = new Map<string, Bid>();
  public executions = new Map<string, Execution>();
  public failedSolversByIntent = new Map<string, Set<string>>();

  public reset() {
    this.intents.clear();
    this.solvers.clear();
    this.bids.clear();
    this.executions.clear();
    this.failedSolversByIntent.clear();
  }

  public getIntents(): Intent[] {
    return Array.from(this.intents.values());
  }

  public getSolvers(): Solver[] {
    return Array.from(this.solvers.values());
  }

  public getBids(): Bid[] {
    return Array.from(this.bids.values());
  }

  public getExecutions(): Execution[] {
    return Array.from(this.executions.values());
  }

  public getFailedSolvers(intentId: string): Set<string> {
    if (!this.failedSolversByIntent.has(intentId)) {
      this.failedSolversByIntent.set(intentId, new Set<string>());
    }
    return this.failedSolversByIntent.get(intentId)!;
  }

  public addFailedSolver(intentId: string, solverId: string) {
    const failed = this.getFailedSolvers(intentId);
    failed.add(solverId);
  }
}

export const db = new InMemoryDatabase();
