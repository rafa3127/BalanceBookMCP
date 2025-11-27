# BalanceBook MCP Server

## Project Description

MCP (Model Context Protocol) Server that integrates the BalanceBookJS library for financial account management with Firebase persistence.

## Technologies

- **Runtime**: Node.js (>=18.x)
- **Language**: TypeScript
- **Accounting Library**: `balance-book-js` (v2.2.0)
- **Persistence**: Firebase Firestore (via FirebaseAdapter)
- **Protocol**: Model Context Protocol SDK (`@modelcontextprotocol/sdk`)

## Architecture

```
┌─────────────────┐     JSON-RPC      ┌─────────────────┐
│  Claude / CLI   │◄────(stdio)──────►│   MCP Server    │
└─────────────────┘                   └─────────────────┘
                                              │
                                      ┌───────┴───────┐
                                      ▼               ▼
                              ┌─────────────┐  ┌─────────────┐
                              │ BalanceBook │  │  Firebase   │
                              │     JS      │  │  Firestore  │
                              └─────────────┘  └─────────────┘
```

## Project Structure

```
src/
├── index.ts                 # Entry point - starts MCP server
├── server.ts                # MCP server configuration
├── tools/
│   ├── index.ts             # Exports all tools
│   ├── accounts.ts          # Account management tools
│   ├── transactions.ts      # Transaction tools (journal entries)
│   └── reports.ts           # Reporting and query tools
├── services/
│   ├── balancebook.ts       # BalanceBookJS wrapper with persistence
│   └── persistence.ts       # Adapter configuration (Memory/Firebase)
└── types/
    └── index.ts             # Shared TypeScript types
```

---

## Development Plan by Phases

### PHASE 1: Project Setup and Basic MCP Server
**Goal**: Have a functional MCP server that responds to Claude

**Tasks**:
- [ ] Configure `package.json` with dependencies and scripts
- [ ] Configure TypeScript (`tsconfig.json`)
- [ ] Create folder structure
- [ ] Implement basic MCP server (`src/index.ts`, `src/server.ts`)
- [ ] Create a test "ping" tool to verify communication
- [ ] Test connection with Claude Code

**Deliverable**: MCP server that responds to a "ping" tool

---

### PHASE 2: BalanceBookJS Integration + MemoryAdapter
**Goal**: Implement accounting logic with in-memory persistence

**Tasks**:
- [ ] Configure BalanceBookJS MemoryAdapter
- [ ] Create `balancebook.ts` service with Factory and persistable classes
- [ ] Implement `create_account` tool
  - Input: `{ name, type, initial_balance?, currency? }`
  - Types: Asset, Liability, Equity, Income, Expense
- [ ] Implement `list_accounts` tool
  - Input: `{ type? }` (optional filter)
- [ ] Implement `get_account` tool
  - Input: `{ account_id }`

**Deliverable**: Basic account CRUD working

---

### PHASE 3: Transactions (Journal Entries)
**Goal**: Implement double-entry bookkeeping with journal entries

**Tasks**:
- [ ] Implement `create_transaction` tool
  - Input: `{ description, entries: [{ account_id, amount, type: 'debit'|'credit' }] }`
  - Validation: debits = credits
- [ ] Implement `list_transactions` tool
  - Input: `{ account_id?, start_date?, end_date? }`
- [ ] Implement `get_transaction` tool
  - Input: `{ transaction_id }`

**Deliverable**: Double-entry transaction system

---

### PHASE 4: Reports and Queries
**Goal**: Financial analysis tools

**Tasks**:
- [ ] Implement `get_account_statement` tool
  - Input: `{ account_id, start_date?, end_date? }`
  - Output: List of movements with running balance
- [ ] Implement `get_balance_sheet` tool
  - Output: Assets, Liabilities, Equity
- [ ] Implement `get_income_statement` tool
  - Input: `{ start_date?, end_date? }`
  - Output: Revenue - Expenses = Net Income

**Deliverable**: Basic financial reports

---

### PHASE 5: Firebase Migration
**Goal**: Real persistence in Firestore

**Tasks**:
- [ ] Configure Firebase Admin SDK
- [ ] Create configuration file for credentials
- [ ] Migrate from MemoryAdapter to FirebaseAdapter
- [ ] Implement connection error handling
- [ ] Add environment variable to select adapter
- [ ] Test full CRUD with Firestore

**Deliverable**: Functional Firebase persistence

---

### PHASE 6: Improvements and Production
**Goal**: Prepare for real-world use

**Tasks**:
- [ ] Add robust input validation
- [ ] Implement detailed error handling
- [ ] Add multi-currency support
- [ ] Document all tools
- [ ] Create README.md with installation instructions
- [ ] Configure for npm publication (optional)

**Deliverable**: Production-ready MCP

---

## MCP Tools (Reference)

| Tool | Description | Phase |
|------|-------------|-------|
| `ping` | Verify connection | 1 |
| `create_account` | Create accounting account | 2 |
| `list_accounts` | List accounts | 2 |
| `get_account` | Get account by ID | 2 |
| `delete_account` | Delete account | 2 |
| `create_transaction` | Create journal entry | 3 |
| `list_transactions` | List transactions | 3 |
| `get_transaction` | Get transaction | 3 |
| `get_account_statement` | Account statement | 4 |
| `get_balance_sheet` | Balance sheet | 4 |
| `get_income_statement` | Income statement | 4 |

## Accounting Concepts (Reference)

### Account Types
- **Asset**: Debit increases, credit decreases
- **Liability**: Credit increases, debit decreases
- **Equity**: Credit increases, debit decreases
- **Income**: Credit increases, debit decreases
- **Expense**: Debit increases, credit decreases

### Double-Entry Bookkeeping
Every transaction must have: `Σ Debits = Σ Credits`

Example - Rent payment:
```
Debit:  Rent Expense     $1000
Credit: Cash             $1000
```

## Environment Variables

```env
# Adapter selection
PERSISTENCE_ADAPTER=memory|firebase

# Firebase (only if PERSISTENCE_ADAPTER=firebase)
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=your-service-account@project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

## Commands

```bash
# Development
npm run dev          # Run in development mode
npm run build        # Compile TypeScript
npm run start        # Run compiled version

# Testing
npm run test         # Run tests
```
