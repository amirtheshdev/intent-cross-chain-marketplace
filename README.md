# Intent Cross-Chain Marketplace

**Team: WE4**

CSI Origin 2026 Hackathon — Problem Statement 10

## About

This project is our MVP for decentralized intent solvers for cross-chain swaps.

The basic idea is that the user doesn't have to decide which bridge, route,
or liquidity source to use. Instead, the user specifies what they want to
receive and different solvers compete to fulfill the request.

For example:

> I want at least 1,980 USDC on Polygon for 2,000 USDC on Ethereum.

The system finds eligible solvers, collects their bids and selects the best
available option.

## How it works

```text
User creates an intent
        ↓
Find eligible solvers
        ↓
Solvers submit bids
        ↓
Compare the bids
        ↓
Select the best solver
        ↓
Execute the intent
        ↓
Verify the result
        ↓
Release settlement
```

## What we have implemented

- Intent creation
- Solver registration
- Solver discovery
- Solver bidding
- Bid scoring
- Solver selection
- Execution tracking
- Fulfillment verification
- Settlement status handling
- Solver reputation
- Failed solver handling
- Solver reassignment

## Solver Bidding

Solvers don't compete only on fees.

The bid evaluation takes into account things such as:

- Output amount
- Solver fee
- Execution time
- Solver reputation

This allows the system to choose a better overall execution instead of
always selecting the cheapest bid.

## Verification

The solver's result is checked against the minimum output specified in the
intent.

Example:

```text
Minimum required: 1980 USDC
Delivered:        1900 USDC

Result: Verification Failed
Settlement: Blocked
```

If a solver fails, the solver can be penalized and the intent can be
reassigned to another eligible solver.

## Settlement

For the current hackathon MVP, execution and settlement are simulated.

The settlement flow is:

```text
Locked
  ↓
Verification
  ↓
Released
```

If verification fails:

```text
Locked
  ↓
Verification Failed
  ↓
Blocked
```

Settlement should not be released before successful verification.

## Project Structure

```text
intent-cross-chain-marketplace/
│
├── backend/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   └── BACKEND_API.md
│
└── files/
    └── frontend
```

## Backend

The backend is built with:

- Node.js
- TypeScript
- Express

### Run locally

```bash
cd backend
npm install
npm run dev
```

The backend runs on port `4000`.

Health check:

```text
GET /health
```

Detailed API information is available in:

`backend/BACKEND_API.md`

## Demo Flow

A normal demo looks like:

```text
2000 USDC
Ethereum → Polygon
Minimum output: 1980 USDC

        ↓

Solvers submit bids

        ↓

Best bid selected

        ↓

Execution started

        ↓

Fulfillment received

        ↓

Verification passed

        ↓

Settlement released
```

We can also demonstrate a failed fulfillment where the delivered amount
does not meet the user's minimum requirement. In that case settlement is
blocked and the intent can be reassigned.

## Current Scope

This is a hackathon MVP.

The current execution and settlement layer is simulated. The main focus of
this version is the intent flow, solver marketplace, bidding, verification,
settlement logic and failure handling.

Some things we plan to add later include:

- Real cross-chain adapters
- Smart contract settlement
- On-chain verification
- Wallet integration
- Persistent database
- Solver staking/slashing
- Production deployment

## Team

**Team Name:** WE4

**Hackathon:** CSI Origin 2026

**Problem Statement:** 10 — Decentralized Intent Solvers for Cross-Chain Swaps
