import { initializeApp } from "firebase/app";
import { 
  getAuth, signInWithPopup, GoogleAuthProvider, 
  GithubAuthProvider, signOut, User as FirebaseUser 
} from "firebase/auth";
import { 
  getFirestore, doc, getDocFromServer, collection, 
  getDocs, setDoc, query, where, deleteDoc, 
  orderBy, limit 
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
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

// Check if we are running with real credentials or template placeholders
export const isFirebaseConfigured = 
  firebaseConfig && 
  firebaseConfig.apiKey && 
  !firebaseConfig.apiKey.includes("placeholder");

let dbInstance: any = null;
let authInstance: any = null;

if (isFirebaseConfigured) {
  try {
    const app = initializeApp(firebaseConfig);
    dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId || "(default)");
    authInstance = getAuth(app);
    
    // Hardened Validate Connection to secure Firestore
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(dbInstance, "test", "connection"));
      } catch (error) {
        if (error instanceof Error && error.message.includes("the client is offline")) {
          console.warn("Please check your offline connection state.");
        }
      }
    };
    testConnection();
  } catch (err) {
    console.error("Firebase startup failure:", err);
  }
}

export const db = dbInstance;
export const auth = authInstance;

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  if (!authInstance) {
    throw new Error("Auth service is currently offline or not initialized.");
  }
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authInstance.currentUser?.uid,
      email: authInstance.currentUser?.email,
      emailVerified: authInstance.currentUser?.emailVerified,
      isAnonymous: authInstance.currentUser?.isAnonymous,
      tenantId: authInstance.currentUser?.tenantId,
      providerInfo: authInstance.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Exception Log: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Authentication Helpers
export async function signInWithGoogle() {
  if (!isFirebaseConfigured) throw new Error("Firebase is not fully provisioned yet.");
  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (err: any) {
    console.error("Google sign in error", err);
    throw err;
  }
}

export async function signInWithGitHub() {
  if (!isFirebaseConfigured) throw new Error("Firebase is not fully provisioned yet.");
  const provider = new GithubAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (err: any) {
    console.error("GitHub sign in error", err);
    throw err;
  }
}

export async function logoutUser() {
  if (!isFirebaseConfigured) return;
  try {
    await signOut(auth);
  } catch (err) {
    console.error("Log out failure", err);
  }
}
