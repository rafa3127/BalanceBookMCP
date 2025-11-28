// Shared types for BalanceBook MCP

export type AccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense';

export type EntryType = 'debit' | 'credit';

export interface AccountInput {
  name: string;
  type: AccountType;
  initial_balance?: number;
  currency?: string;
}

export interface TransactionEntry {
  account_id: string;
  amount: number;
  type: EntryType;
}

export interface TransactionInput {
  description: string;
  entries: TransactionEntry[];
  date?: string;
}
