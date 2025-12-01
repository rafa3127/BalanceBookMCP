import { Factory, MemoryAdapter, FirebaseAdapter } from 'balance-book-js/persistence';
import admin from 'firebase-admin';
import { readFileSync, existsSync } from 'fs';

// ===========================================
// ADAPTER CONFIGURATION
// ===========================================
// Uses Firebase if credentials are available, otherwise falls back to Memory
// Supports:
//   1. GOOGLE_APPLICATION_CREDENTIALS (path to JSON file)
//   2. Individual env vars (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)

function initializeFirebase(): { initialized: boolean; projectId?: string } {
  // Skip if already initialized
  if (admin.apps.length > 0) {
    return { initialized: true, projectId: admin.apps[0]?.options.projectId as string };
  }

  // Option 1: JSON file path
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (credentialsPath && existsSync(credentialsPath)) {
    try {
      const serviceAccount = JSON.parse(readFileSync(credentialsPath, 'utf8'));
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: serviceAccount.project_id,
      });
      console.error('Firebase initialized with credentials file');
      return { initialized: true, projectId: serviceAccount.project_id };
    } catch (e) {
      console.error('Failed to load credentials file:', e);
    }
  }

  // Option 2: Individual env vars
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    // Handle escaped newlines from env vars
    privateKey = privateKey.replace(/\\n/g, '\n');

    try {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
        projectId,
      });
      console.error('Firebase initialized with env vars');
      return { initialized: true, projectId };
    } catch (e) {
      console.error('Failed to initialize Firebase with env vars:', e);
    }
  }

  return { initialized: false };
}

function createAdapter() {
  const firebase = initializeFirebase();

  if (firebase.initialized) {
    console.error('Using FirebaseAdapter for persistence');
    // Pass the Firestore instance directly (dependency injection)
    return new FirebaseAdapter(admin.firestore());
  }

  console.error('Using MemoryAdapter for persistence (no Firebase credentials found)');
  return new MemoryAdapter();
}

const adapter = createAdapter();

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
