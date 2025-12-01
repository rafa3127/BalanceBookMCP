import {
  Account,
  Asset,
  Liability,
  Equity,
  Income,
  Expense,
} from '../services/persistence.js';
import type { AccountType } from '../types/index.js';

// Map of account type to class
const accountClassMap = {
  asset: Asset,
  liability: Liability,
  equity: Equity,
  income: Income,
  expense: Expense,
} as const;

// ===========================================
// TOOL DEFINITIONS (for ListToolsRequestSchema)
// ===========================================
export const accountTools = [
  {
    name: 'create_account',
    description: 'Create a new accounting account. Types: asset, liability, equity, income, expense.',
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Account name (e.g., "Cash", "Accounts Payable", "Sales Revenue")',
        },
        type: {
          type: 'string',
          enum: ['asset', 'liability', 'equity', 'income', 'expense'],
          description: 'Account type',
        },
        initial_balance: {
          type: 'number',
          description: 'Initial balance (default: 0)',
        },
        currency: {
          type: 'string',
          description: 'Currency code (default: USD)',
        },
      },
      required: ['name', 'type'],
    },
  },
  {
    name: 'list_accounts',
    description: 'List accounts with optional filters for type, name, and balance.',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['asset', 'liability', 'equity', 'income', 'expense'],
          description: 'Filter by account type (optional)',
        },
        name_contains: {
          type: 'string',
          description: 'Filter accounts whose name contains this substring (case-sensitive)',
        },
        name_starts_with: {
          type: 'string',
          description: 'Filter accounts whose name starts with this prefix',
        },
        balance_min: {
          type: 'number',
          description: 'Minimum balance (inclusive)',
        },
        balance_max: {
          type: 'number',
          description: 'Maximum balance (inclusive)',
        },
        limit: {
          type: 'number',
          description: 'Maximum number of accounts to return',
        },
        offset: {
          type: 'number',
          description: 'Number of accounts to skip (for pagination)',
        },
        order_by: {
          type: 'string',
          enum: ['name', 'balance', 'type'],
          description: 'Field to sort by (default: name)',
        },
        order_direction: {
          type: 'string',
          enum: ['asc', 'desc'],
          description: 'Sort direction (default: asc)',
        },
      },
      required: [],
    },
  },
  {
    name: 'get_account',
    description: 'Get an account by its ID.',
    inputSchema: {
      type: 'object',
      properties: {
        account_id: {
          type: 'string',
          description: 'The account ID',
        },
      },
      required: ['account_id'],
    },
  },
  {
    name: 'delete_account',
    description: 'Delete an account by its ID.',
    inputSchema: {
      type: 'object',
      properties: {
        account_id: {
          type: 'string',
          description: 'The account ID to delete',
        },
      },
      required: ['account_id'],
    },
  },
];

// ===========================================
// TOOL HANDLERS
// ===========================================

interface CreateAccountArgs {
  name: string;
  type: AccountType;
  initial_balance?: number;
  currency?: string;
}

export async function handleCreateAccount(args: CreateAccountArgs) {
  const { name, type, initial_balance = 0, currency = 'USD' } = args;

  const AccountClass = accountClassMap[type];
  if (!AccountClass) {
    throw new Error(`Invalid account type: ${type}`);
  }

  // Create the account with initial balance and currency
  const account = new AccountClass(name, initial_balance, currency);
  await account.save();

  return {
    success: true,
    account: {
      id: account.id,
      name: account.name,
      type,
      balance: account.getBalance(),
      currency,
    },
  };
}

interface ListAccountsArgs {
  type?: AccountType;
  name_contains?: string;
  name_starts_with?: string;
  balance_min?: number;
  balance_max?: number;
  limit?: number;
  offset?: number;
  order_by?: 'name' | 'balance' | 'type';
  order_direction?: 'asc' | 'desc';
}

// Map stored type to our AccountType
const storedTypeMap: Record<string, AccountType> = {
  'ASSET': 'asset',
  'LIABILITY': 'liability',
  'EQUITY': 'equity',
  'INCOME': 'income',
  'EXPENSE': 'expense',
};

// Map order_by field to actual field path in storage
const orderByFieldMap: Record<string, string> = {
  'name': 'name',
  'balance': 'balance.amount',
  'type': 'type',
};

export async function handleListAccounts(args: ListAccountsArgs) {
  const {
    type,
    name_contains,
    name_starts_with,
    balance_min,
    balance_max,
    limit,
    offset,
    order_by = 'name',
    order_direction = 'asc',
  } = args;

  // Build query filters using IQueryFilters
  const filters: any = {
    $where: [],
    $orderBy: {
      field: orderByFieldMap[order_by] || 'name',
      direction: order_direction,
    },
  };

  // Add type filter
  if (type) {
    filters.$where.push({
      field: 'type',
      operator: '==',
      value: type.toUpperCase(),
    });
  }

  // Add name filters
  if (name_starts_with) {
    filters.$where.push({
      field: 'name',
      operator: 'startsWith',
      value: name_starts_with,
    });
  }

  if (name_contains) {
    filters.$where.push({
      field: 'name',
      operator: 'includes',
      value: name_contains,
    });
  }

  // Add balance filters
  if (balance_min !== undefined) {
    filters.$where.push({
      field: 'balance.amount',
      operator: '>=',
      value: balance_min,
    });
  }

  if (balance_max !== undefined) {
    filters.$where.push({
      field: 'balance.amount',
      operator: '<=',
      value: balance_max,
    });
  }

  // Add pagination
  if (limit !== undefined) {
    filters.$limit = limit;
  }

  if (offset !== undefined) {
    filters.$offset = offset;
  }

  // Remove empty $where array
  if (filters.$where.length === 0) {
    delete filters.$where;
  }

  // Query with filters
  const allAccounts = await Account.findAll(filters);

  // Map to response format
  const accounts = allAccounts.map((acc: any) => {
    const accountType: AccountType = storedTypeMap[acc.type] || 'asset';

    return {
      id: acc.id,
      name: acc.name,
      type: accountType,
      balance: acc.getBalance(),
    };
  });

  return {
    count: accounts.length,
    accounts,
  };
}

interface GetAccountArgs {
  account_id: string;
}

export async function handleGetAccount(args: GetAccountArgs) {
  const { account_id } = args;

  const account = await Account.findById(account_id) as any;
  if (!account) {
    throw new Error(`Account not found: ${account_id}`);
  }

  // Get type from stored data
  const accountType: AccountType = storedTypeMap[account.type] || 'asset';

  return {
    id: account.id,
    name: account.name,
    type: accountType,
    balance: account.getBalance(),
  };
}

interface DeleteAccountArgs {
  account_id: string;
}

export async function handleDeleteAccount(args: DeleteAccountArgs) {
  const { account_id } = args;

  const account = await Account.findById(account_id);
  if (!account) {
    throw new Error(`Account not found: ${account_id}`);
  }

  const accountName = account.name;
  await account.delete();

  return {
    success: true,
    message: `Account "${accountName}" (${account_id}) deleted successfully`,
  };
}
