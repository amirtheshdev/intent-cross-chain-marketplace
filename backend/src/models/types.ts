export type IntentStatus =
  | 'OPEN'
  | 'AUCTION'
  | 'SELECTED'
  | 'EXECUTING'
  | 'VERIFYING'
  | 'SETTLED'
  | 'FAILED';

export interface Intent {
  id: string;
  user: string;
  sourceChain: string;
  destinationChain: string;
  inputAsset: string;
  inputAmount: number;
  outputAsset: string;
  minOutputAmount: number;
  deadline: number; // Unix timestamp in milliseconds
  status: IntentStatus;
  selectedSolver: string | null; // Solver ID
  selectedBid: string | null; // Bid ID
  createdAt: number;
}

export interface Solver {
  id: string;
  name: string;
  supportedChains: string[];
  liquidity: Record<string, number>; // Asset -> Amount
  reputation: number;
  successfulExecutions: number;
  failedExecutions: number;
  active: boolean;
}

export type BidStatus = 'PENDING' | 'WINNER' | 'REJECTED';

export interface Bid {
  id: string;
  intentId: string;
  solverId: string;
  outputAmount: number;
  fee: number;
  estimatedTime: number; // in seconds
  score: number;
  status: BidStatus;
}

export type ExecutionStatus = 'PENDING' | 'EXECUTING' | 'VERIFYING' | 'SUCCESS' | 'FAILED';

export interface Execution {
  id: string;
  intentId: string;
  solverId: string;
  inputLocked: boolean;
  outputDelivered: boolean;
  deliveredAmount: number;
  status: ExecutionStatus;
  createdAt: number;
}

export type SettlementStatus = 'LOCKED' | 'VERIFYING' | 'RELEASED' | 'FAILED' | 'BLOCKED';

export interface Settlement {
  intentId: string;
  status: SettlementStatus;
  lockedAmount: number;
  lockedAsset: string;
}
