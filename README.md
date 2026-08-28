# Intent Cross-Chain Marketplace

> Hackathon MVP — CSI Origin 2026 | Problem Statement 10

## 🚀 Overview

Intent Cross-Chain Marketplace is an intent-based execution marketplace
designed for cross-chain swaps.

Instead of requiring users to manually choose a bridge, route, or
liquidity source, the user specifies the desired outcome and independent
solvers compete to fulfill that intent.

### Example

A user can express:

> "I want at least 1,980 USDC on Polygon from 2,000 USDC on Ethereum."

The protocol then allows eligible solvers to compete for the execution.

---

## 🔄 Core Flow

```text
User Intent
     ↓
Solver Discovery
     ↓
Competitive Bidding
     ↓
Bid Evaluation
     ↓
Best Solver Selection
     ↓
Execution
     ↓
Fulfillment Verification
     ↓
Settlement
