import {
  Account,
  Asset,
  Liability,
  Equity,
  Income,
  Expense,
  JournalEntry,
} from '../services/persistence.js';
import type { EntryType } from '../types/index.js';

// ===========================================
// TOOL DEFINITIONS
// ===========================================
export const transactionTools = [
  {
    name: 'create_transaction',
    description: 'Create a new transaction (journal entry) with double-entry bookkeeping. Debits must equal credits.',
    inputSchema: {
      type: 'object',
      properties: {
        description: {
          type: 'string',
          description: 'Description of the transaction (e.g., "Monthly rent payment")',
        },
        entries: {
          type: 'array',
          description: 'Array of debit/credit entries. Sum of debits must equal sum of credits.',
          items: {
            type: 'object',
            properties: {
              account_id: {
                type: 'string',
                description: 'The account ID',
              },
              amount: {
                type: 'number',
                description: 'The amount (positive number)',
              },
              type: {
                type: 'string',
                enum: ['debit', 'credit'],
                description: 'Entry type: debit or credit',
              },
            },
            required: ['account_id', 'amount', 'type'],
          },
        },
        date: {
          type: 'string',
          description: 'Transaction date (ISO 8601 format). Defaults to now.',
        },
      },
      required: ['description', 'entries'],
    },
  },
  {
    name: 'list_transactions',
    description: 'List all transactions (journal entries).',
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'number',
          description: 'Maximum number of transactions to return (default: 50)',
        },
      },
      required: [],
    },
  },
  {
    name: 'get_transaction',
    description: 'Get a transaction by its ID.',
    inputSchema: {
      type: 'object',
      properties: {
        transaction_id: {
          type: 'string',
          description: 'The transaction ID',
        },
      },
      required: ['transaction_id'],
    },
  },
];

// ===========================================
// TOOL HANDLERS
// ===========================================

interface TransactionEntryInput {
  account_id: string;
  amount: number;
  type: EntryType;
}

interface CreateTransactionArgs {
  description: string;
  entries: TransactionEntryInput[];
  date?: string;
}

export async function handleCreateTransaction(args: CreateTransactionArgs) {
  const { description, entries, date } = args;

  if (!entries || entries.length < 2) {
    throw new Error('A transaction requires at least 2 entries (debit and credit)');
  }

  // Validate that debits equal credits before proceeding
  const totalDebits = entries
    .filter(e => e.type === 'debit')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalCredits = entries
    .filter(e => e.type === 'credit')
    .reduce((sum, e) => sum + e.amount, 0);

  if (Math.abs(totalDebits - totalCredits) > 0.001) {
    throw new Error(
      `Transaction not balanced. Debits: ${totalDebits}, Credits: ${totalCredits}. ` +
      `Difference: ${Math.abs(totalDebits - totalCredits)}`
    );
  }

  // Create journal entry
  const journalEntry = new JournalEntry(
    description,
    date ? new Date(date) : new Date()
  );

  // Load accounts and add entries
  const accountsUsed: Array<{ id: string; name: string; type: EntryType; amount: number }> = [];

  for (const entry of entries) {
    const account = await Account.findById(entry.account_id);
    if (!account) {
      throw new Error(`Account not found: ${entry.account_id}`);
    }

    journalEntry.addEntry(account, entry.amount, entry.type);
    accountsUsed.push({
      id: entry.account_id,
      name: account.name,
      type: entry.type,
      amount: entry.amount,
    });
  }

  // Commit the transaction (applies to accounts)
  journalEntry.commit();

  // Save the journal entry
  await journalEntry.save();

  // Save all affected accounts (their balances have changed)
  for (const entry of entries) {
    const account = await Account.findById(entry.account_id);
    if (account) {
      await account.save();
    }
  }

  return {
    success: true,
    transaction: {
      id: journalEntry.id,
      description,
      date: journalEntry.date,
      entries: accountsUsed,
      totals: {
        debits: totalDebits,
        credits: totalCredits,
      },
    },
  };
}

interface ListTransactionsArgs {
  limit?: number;
}

export async function handleListTransactions(args: ListTransactionsArgs) {
  const { limit = 50 } = args;

  const transactions = await JournalEntry.findAll();

  // Get the most recent transactions up to limit
  const limitedTransactions = transactions.slice(0, limit);

  const result = limitedTransactions.map((tx: InstanceType<typeof JournalEntry>) => ({
    id: tx.id,
    description: tx.description,
    date: tx.date,
    is_committed: tx.isCommitted(),
    totals: {
      debits: tx.getDebitTotal(),
      credits: tx.getCreditTotal(),
    },
  }));

  return {
    count: result.length,
    total: transactions.length,
    transactions: result,
  };
}

interface GetTransactionArgs {
  transaction_id: string;
}

export async function handleGetTransaction(args: GetTransactionArgs) {
  const { transaction_id } = args;

  const transaction = await JournalEntry.findById(transaction_id);
  if (!transaction) {
    throw new Error(`Transaction not found: ${transaction_id}`);
  }

  return {
    id: transaction.id,
    description: transaction.description,
    date: transaction.date,
    is_committed: transaction.isCommitted(),
    is_balanced: transaction.isBalanced(),
    entries: transaction.getDetails(),
    totals: {
      debits: transaction.getDebitTotal(),
      credits: transaction.getCreditTotal(),
    },
  };
}
