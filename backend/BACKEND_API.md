# Cross-Chain Solver Marketplace Backend API Documentation

This document describes the API endpoints, JSON payloads, and integration sequences for the Intent Solver Marketplace.

* **Base URL**: `http://localhost:4000`
* **Content-Type**: `application/json`

---

## Data Models

### 1. Intent Statuses
`OPEN` ➔ `AUCTION` ➔ `SELECTED` ➔ `EXECUTING` ➔ `VERIFYING` ➔ `SETTLED` | `FAILED`

### 2. Bid Statuses
`PENDING` ➔ `WINNER` | `REJECTED`

### 3. Execution Statuses
`PENDING` ➔ `EXECUTING` ➔ `VERIFYING` ➔ `SUCCESS` | `FAILED`

### 4. Settlement Statuses
`LOCKED` ➔ `VERIFYING` ➔ `RELEASED` | `BLOCKED` (through `FAILED` transition)

---

## Endpoint Reference

### General

#### Health Check
* **Endpoint**: `GET /health`
* **Response JSON**:
  ```json
  {
    "status": "OK",
    "timestamp": "2026-08-28T09:39:59.973Z"
  }
  ```

#### Reset Demo State
Clears all in-memory data and loads the initial test state (1 demo intent, 3 competing solvers, 3 bids).
* **Endpoint**: `POST /api/demo/reset`
* **Response JSON**:
  ```json
  {
    "message": "Demo state initialized successfully",
    "intents": [
      {
        "id": "demo-intent-123",
        "user": "user-demo",
        "sourceChain": "Ethereum",
        "destinationChain": "Polygon",
        "inputAsset": "USDC",
        "inputAmount": 2000,
        "outputAsset": "USDC",
        "minOutputAmount": 1980,
        "deadline": 1787913600026,
        "status": "OPEN",
        "selectedSolver": null,
        "selectedBid": null,
        "createdAt": 1787910000026
      }
    ],
    "solvers": [ ... ],
    "bids": [ ... ]
  }
  ```

---

### Intents

#### Register Swap Intent
* **Endpoint**: `POST /api/intents`
* **Request JSON**:
  ```json
  {
    "user": "user-123",
    "sourceChain": "Ethereum",
    "destinationChain": "Polygon",
    "inputAsset": "USDC",
    "inputAmount": 2000,
    "outputAsset": "USDC",
    "minOutputAmount": 1980,
    "deadline": 1787913600000
  }
  ```
* **Response JSON**:
  ```json
  {
    "id": "generated-uuid",
    "user": "user-123",
    "sourceChain": "Ethereum",
    "destinationChain": "Polygon",
    "inputAsset": "USDC",
    "inputAmount": 2000,
    "outputAsset": "USDC",
    "minOutputAmount": 1980,
    "deadline": 1787913600000,
    "status": "OPEN",
    "selectedSolver": null,
    "selectedBid": null,
    "createdAt": 1787910000000
  }
  ```

#### Get All Intents
* **Endpoint**: `GET /api/intents`
* **Response JSON**:
  ```json
  [
    {
      "id": "demo-intent-123",
      "user": "user-demo",
      ...
    }
  ]
  ```

#### Get Complete Intent State
Bundles the intent metadata, all bids, selected solver details, execution tracking, and simulated settlement escrow state.
* **Endpoint**: `GET /api/intents/:id`
* **Response JSON**:
  ```json
  {
    "intent": {
      "id": "demo-intent-123",
      "status": "SELECTED",
      ...
    },
    "bids": [ ... ],
    "selectedSolver": {
      "id": "beta-solver",
      "name": "Beta Solver",
      ...
    },
    "execution": {
      "id": "exec-uuid",
      "status": "EXECUTING",
      ...
    },
    "settlement": {
      "intentId": "demo-intent-123",
      "status": "LOCKED",
      "lockedAmount": 2000,
      "lockedAsset": "USDC"
    }
  }
  ```

---

### Solvers & Auctions

#### Register Solver
* **Endpoint**: `POST /api/solvers`
* **Request JSON**:
  ```json
  {
    "id": "solver-id",
    "name": "Delta Solver",
    "supportedChains": ["Ethereum", "Arbitrum"],
    "liquidity": { "USDC": 100000 },
    "reputation": 95
  }
  ```
* **Response JSON**: Returns the solver object with default values initialized.

#### Get Active Solvers List
* **Endpoint**: `GET /api/solvers`

#### Discover Eligible Solvers
Lists active solvers matching chain and output liquidity conditions.
* **Endpoint**: `GET /api/solvers/eligible/:intentId`

#### Submit Solver Bid
* **Endpoint**: `POST /api/solvers/bid`
* **Request JSON**:
  ```json
  {
    "intentId": "demo-intent-123",
    "solverId": "alpha-solver",
    "outputAmount": 1990,
    "fee": 4,
    "estimatedTime": 60
  }
  ```
* **Response JSON**: Returns the registered `PENDING` bid.

#### Trigger Solver Auction
Executes composite ranking logic and assigns the highest score.
`score = outputAmount - fee - (estimatedTime * 0.1) + (reputation * 0.05)`
* **Endpoint**: `POST /api/solvers/auction/:intentId`
* **Response JSON**:
  ```json
  {
    "bids": [
      { "id": "alpha-bid", "status": "REJECTED", "score": 1984.75, ... },
      { "id": "beta-bid", "status": "WINNER", "score": 1991.4, ... }
    ],
    "winner": { "id": "beta-bid", "solverId": "beta-solver", ... },
    "intent": { "id": "demo-intent-123", "status": "SELECTED", ... },
    "selectionReason": "Solver 'Beta Solver' selected because it achieved the highest composite score..."
  }
  ```

---

### Executions & Settlement

#### Lock Assets and Start Execution
* **Endpoint**: `POST /api/executions/:intentId/start`
* **Response JSON**:
  ```json
  {
    "id": "exec-uuid",
    "intentId": "demo-intent-123",
    "solverId": "beta-solver",
    "inputLocked": true,
    "outputDelivered": false,
    "deliveredAmount": 0,
    "status": "EXECUTING",
    "createdAt": 1787910000000
  }
  ```

#### Solver Claims Delivery
* **Endpoint**: `POST /api/executions/:executionId/fulfill`
* **Request JSON**:
  ```json
  {
    "actualDeliveredAmount": 1996
  }
  ```
* **Response JSON**: Returns updated execution in `"VERIFYING"` status.

#### Verify On-Chain Fulfillment
Checks if delivered amount $\ge$ min output amount. Triggers release or penalize/slashes.
* **Endpoint**: `POST /api/executions/:executionId/verify`
* **Response JSON (SUCCESS)**:
  ```json
  {
    "verified": true,
    "settlementStatus": "RELEASED",
    "penaltyInformation": null,
    "solverReputation": 99,
    "execution": { "id": "exec-uuid", "status": "SUCCESS", ... },
    "intent": { "id": "demo-intent-123", "status": "SETTLED", ... },
    "solver": { "id": "beta-solver", "reputation": 99, "successfulExecutions": 1, ... }
  }
  ```
* **Response JSON (FAILURE)**:
  ```json
  {
    "verified": false,
    "settlementStatus": "BLOCKED",
    "penaltyInformation": {
      "reputationSlashed": 10,
      "failedExecutionsIncremented": 1
    },
    "solverReputation": 88,
    "execution": { "id": "exec-uuid", "status": "FAILED", ... },
    "intent": { "id": "demo-intent-123", "status": "FAILED", ... },
    "solver": { "id": "beta-solver", "reputation": 88, "failedExecutions": 1, ... }
  }
  ```

#### Reassign Failed Execution
Excludes the failed solver, ranks remaining bids, selects the next winner, and restarts execution.
* **Endpoint**: `POST /api/executions/:executionId/reassign`
* **Response JSON**:
  ```json
  {
    "previousSolver": { "id": "beta-solver", "name": "Beta Solver", ... },
    "failedReason": "Delivered amount (1900) was less than minimum required amount (1980)",
    "newSolver": { "id": "alpha-solver", "name": "Alpha Solver", ... },
    "newExecution": { "id": "new-exec-uuid", "status": "EXECUTING", "inputLocked": true, ... },
    "newBid": { "id": "alpha-bid", "status": "WINNER", ... }
  }
  ```

---

## Integration Workflow Sequences

### Sequence A: Happy Path (Successful Swap)
1. **Reset State**: `POST /api/demo/reset` (or manually register swap intent using `POST /api/intents`).
2. **Execute Auction**: `POST /api/solvers/auction/demo-intent-123`.
3. **Escrow Lock**: `POST /api/executions/demo-intent-123/start`.
4. **Deliver Output**: `POST /api/executions/:executionId/fulfill` with body `{"actualDeliveredAmount": 1996}`.
5. **Verify Receipt**: `POST /api/executions/:executionId/verify` ➔ settlement released, reputation incremented.

### Sequence B: Failure Path & Reassignment
1. **Reset State**: `POST /api/demo/reset`.
2. **Execute Auction**: `POST /api/solvers/auction/demo-intent-123` (Beta wins).
3. **Escrow Lock**: `POST /api/executions/demo-intent-123/start`.
4. **Lie / Fail Delivery**: `POST /api/executions/:executionId/fulfill` with body `{"actualDeliveredAmount": 1900}` (under-delivers).
5. **Verification**: `POST /api/executions/:executionId/verify` ➔ fails, settlement is `BLOCKED`, Beta Solver's reputation slashed by `-10`.
6. **Reassign Solver**: `POST /api/executions/:executionId/reassign` ➔ ignores Beta Solver, selects `Alpha Solver` (second highest score), starts a new execution, and transitions settlement back to `LOCKED`.
7. **Alpha Solver Fulfills**: `POST /api/executions/:newExecutionId/fulfill` with body `{"actualDeliveredAmount": 1990}`.
8. **Verify Alpha**: `POST /api/executions/:newExecutionId/verify` ➔ succeeds, settlement released to Alpha.
