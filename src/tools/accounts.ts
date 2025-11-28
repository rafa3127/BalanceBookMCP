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
    description: 'List all accounts, optionally filtered by type.',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['asset', 'liability', 'equity', 'income', 'expense'],
          description: 'Filter by account type (optional)',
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

  // Create the account with initial balance
  const account = new AccountClass(name, initial_balance);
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
}

export async function handleListAccounts(args: ListAccountsArgs) {
  const { type } = args;

  // Get all accounts
  const allAccounts = await Account.findAll();

  // Filter by type if specified
  let filteredAccounts = allAccounts;
  if (type) {
    const AccountClass = accountClassMap[type];
    if (AccountClass) {
      filteredAccounts = allAccounts.filter(
        (acc: InstanceType<typeof Account>) => acc instanceof AccountClass
      );
    }
  }

  // Map to response format
  const accounts = filteredAccounts.map((acc: InstanceType<typeof Account>) => {
    // Determine type based on instance
    let accountType: AccountType = 'asset';
    if (acc instanceof Asset) accountType = 'asset';
    else if (acc instanceof Liability) accountType = 'liability';
    else if (acc instanceof Equity) accountType = 'equity';
    else if (acc instanceof Income) accountType = 'income';
    else if (acc instanceof Expense) accountType = 'expense';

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

  const account = await Account.findById(account_id);
  if (!account) {
    throw new Error(`Account not found: ${account_id}`);
  }

  // Determine type based on instance
  let accountType: AccountType = 'asset';
  if (account instanceof Asset) accountType = 'asset';
  else if (account instanceof Liability) accountType = 'liability';
  else if (account instanceof Equity) accountType = 'equity';
  else if (account instanceof Income) accountType = 'income';
  else if (account instanceof Expense) accountType = 'expense';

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
