"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
class InMemoryDatabase {
    intents = new Map();
    solvers = new Map();
    bids = new Map();
    executions = new Map();
    failedSolversByIntent = new Map();
    reset() {
        this.intents.clear();
        this.solvers.clear();
        this.bids.clear();
        this.executions.clear();
        this.failedSolversByIntent.clear();
    }
    getIntents() {
        return Array.from(this.intents.values());
    }
    getSolvers() {
        return Array.from(this.solvers.values());
    }
    getBids() {
        return Array.from(this.bids.values());
    }
    getExecutions() {
        return Array.from(this.executions.values());
    }
    getFailedSolvers(intentId) {
        if (!this.failedSolversByIntent.has(intentId)) {
            this.failedSolversByIntent.set(intentId, new Set());
        }
        return this.failedSolversByIntent.get(intentId);
    }
    addFailedSolver(intentId, solverId) {
        const failed = this.getFailedSolvers(intentId);
        failed.add(solverId);
    }
}
exports.db = new InMemoryDatabase();
