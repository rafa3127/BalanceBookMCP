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
    description: 'List transactions (journal entries) with optional filters for date range, account, and description.',
    inputSchema: {
      type: 'object',
      properties: {
        account_id: {
          type: 'string',
          description: 'Filter transactions that involve this account ID',
        },
        start_date: {
          type: 'string',
          description: 'Filter transactions on or after this date (ISO 8601 format)',
        },
        end_date: {
          type: 'string',
          description: 'Filter transactions on or before this date (ISO 8601 format)',
        },
        description_contains: {
          type: 'string',
          description: 'Filter transactions whose description contains this substring',
        },
        limit: {
          type: 'number',
          description: 'Maximum number of transactions to return (default: 50)',
        },
        offset: {
          type: 'number',
          description: 'Number of transactions to skip (for pagination)',
        },
        order_by: {
          type: 'string',
          enum: ['date', 'description'],
          description: 'Field to sort by (default: date)',
        },
        order_direction: {
          type: 'string',
          enum: ['asc', 'desc'],
          description: 'Sort direction (default: desc for most recent first)',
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
  const loadedAccounts: Map<string, any> = new Map();

  for (const entry of entries) {
    // Check if we already loaded this account (same account can appear in multiple entries)
    let account = loadedAccounts.get(entry.account_id);
    if (!account) {
      const foundAccount = await Account.findById(entry.account_id);
      if (!foundAccount) {
        throw new Error(`Account not found: ${entry.account_id}`);
      }
      account = foundAccount;
      loadedAccounts.set(entry.account_id, account);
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

  // Save all affected accounts - use the SAME instances that were modified by commit()
  for (const account of loadedAccounts.values()) {
    await account.save();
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
  account_id?: string;
  start_date?: string;
  end_date?: string;
  description_contains?: string;
  limit?: number;
  offset?: number;
  order_by?: 'date' | 'description';
  order_direction?: 'asc' | 'desc';
}

export async function handleListTransactions(args: ListTransactionsArgs) {
  const {
    account_id,
    start_date,
    end_date,
    description_contains,
    limit = 50,
    offset,
    order_by = 'date',
    order_direction = 'desc',
  } = args;

  // Build query filters using IQueryFilters
  const filters: any = {
    $where: [],
    $orderBy: {
      field: order_by,
      direction: order_direction,
    },
    $limit: limit,
  };

  // Add date range filters
  if (start_date) {
    filters.$where.push({
      field: 'date',
      operator: '>=',
      value: new Date(start_date),
    });
  }

  if (end_date) {
    filters.$where.push({
      field: 'date',
      operator: '<=',
      value: new Date(end_date),
    });
  }

  // Add description filter
  if (description_contains) {
    filters.$where.push({
      field: 'description',
      operator: 'includes',
      value: description_contains,
    });
  }

  // Add account filter - filter by entries containing the account
  // Note: This uses 'contains' operator which checks if array contains a value
  // The entries array has objects with accountId, so we need to handle this differently
  // For now, we'll do in-memory filtering for account_id since it's a nested array search
  let filterByAccountInMemory = false;
  if (account_id) {
    // We'll filter in memory after the query since entries is an array of objects
    filterByAccountInMemory = true;
  }

  // Add pagination
  if (offset !== undefined) {
    filters.$offset = offset;
  }

  // Remove empty $where array
  if (filters.$where.length === 0) {
    delete filters.$where;
  }

  // Query with filters
  let transactions = await JournalEntry.findAll(filters);

  // In-memory filter for account_id (since entries is an array of objects)
  if (filterByAccountInMemory && account_id) {
    transactions = transactions.filter((tx: any) => {
      // Use getEntries() method since entries is private
      const entries = tx.getEntries ? tx.getEntries() : [];
      return entries.some((entry: any) => entry.account?.id === account_id);
    });
  }

  const result = transactions.map((tx: InstanceType<typeof JournalEntry>) => ({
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
