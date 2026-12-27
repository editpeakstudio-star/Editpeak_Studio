import { initializeApp } from 'firebase/app';
import {
  ActionCodeSettings,
  browserSessionPersistence,
  getAuth,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'editpeakstudio@gmail.com';
export const PRODUCTION_ADMIN_URL = 'https://editpeak-studio.web.app/admin';
export const AUTH_ACTION_CODE_SETTINGS: ActionCodeSettings = {
  url: PRODUCTION_ADMIN_URL,
  handleCodeInApp: false,
};
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

if (!FIRESTORE_DATABASE_ID || FIRESTORE_DATABASE_ID === '(default)') {
  throw new Error(
    'Expected named Firestore database ID "ai-studio-editpeakportfoli-92f7bc63-5610-4002-99de-2001bd8da056" in firebase-applet-config.json.'
  );
}

const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    localCache: memoryLocalCache(),
  },
  FIRESTORE_DATABASE_ID
);
export const auth = getAuth(app);

// Keep admin auth scoped to the active browser session (cleared when browser/tab closes).
void setPersistence(auth, browserSessionPersistence).catch((err) => {
  console.warn('Could not apply session persistence:', err);
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration — client appears offline.');
      return false;
    }
    // Permission denied confirms the Firestore backend responded normally.
    return true;
  }
}

export function getReadableErrorMessage(error: unknown, fallback = 'Operation failed.'): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Permission denied by Firestore Security Rules. Verify you are signed in as an authorized admin.';
        }
        return parsed.error;
      }
    } catch {
      // Plain error message
    }
    return error.message || fallback;
  }
  return fallback;
}
