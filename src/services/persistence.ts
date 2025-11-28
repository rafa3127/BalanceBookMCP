import { Factory, MemoryAdapter } from 'balance-book-js/persistence';

// ===========================================
// ADAPTER CONFIGURATION
// ===========================================
// Change this to FirebaseAdapter for production:
//
// import { FirebaseAdapter } from 'balance-book-js/persistence';
// const adapter = new FirebaseAdapter({
//   credential: admin.credential.cert(serviceAccount),
//   projectId: process.env.FIREBASE_PROJECT_ID
// });

const adapter = new MemoryAdapter();

// ===========================================
// FACTORY & CLASSES
// ===========================================
const factory = new Factory(adapter);

// Create persistable classes
const {
  Account,
  Asset,
  Liability,
  Equity,
  Income,
  Expense,
  JournalEntry,
} = factory.createClasses();

// Export everything
export {
  adapter,
  factory,
  Account,
  Asset,
  Liability,
  Equity,
  Income,
  Expense,
  JournalEntry,
};
