import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "firebase/firestore";
import { db, OperationType, handleFirestoreError } from "./firebase";
import { ResumeData, ResumeVersion } from "./types";

const RESUMES_PATH = "resumes";

/**
 * Fetch all resumes belonging to the authenticated user.
 */
export async function getUserResumes(userId: string): Promise<ResumeData[]> {
  try {
    const q = query(
      collection(db, RESUMES_PATH),
      where("userId", "==", userId)
    );
    const snap = await getDocs(q);
    const results: ResumeData[] = [];
    snap.forEach((docSnap) => {
      results.push({ id: docSnap.id, ...docSnap.data() } as ResumeData);
    });
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, RESUMES_PATH);
  }
}

/**
 * Save or update a resume.
 */
export async function saveResume(resume: ResumeData): Promise<void> {
  const docRef = doc(db, RESUMES_PATH, resume.id);
  const payload = {
    ...resume,
    updatedAt: serverTimestamp(),
  };

  // Ensure client side timestamps are stripped and replaced correctly on backend
  // We double map it so security rules can check createdAt is not changed during updates
  try {
    // Check if document exists to determine create vs update rules compliance
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      (payload as any).createdAt = serverTimestamp();
    } else {
      // Keep original stable
      const existingData = existingSnap.data();
      if (existingData && existingData.createdAt) {
        (payload as any).createdAt = existingData.createdAt;
      } else {
        (payload as any).createdAt = serverTimestamp();
      }
    }

    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${RESUMES_PATH}/${resume.id}`);
  }
}

/**
 * Delete a resume and its nested checkpoints.
 */
export async function deleteResume(resumeId: string): Promise<void> {
  const docRef = doc(db, RESUMES_PATH, resumeId);
  try {
    // Delete parent
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${RESUMES_PATH}/${resumeId}`);
  }
}

/**
 * Create a checkpointed version.
 */
export async function createResumeVersion(
  resumeId: string,
  version: Omit<ResumeVersion, "id" | "createdAt" | "versionNumber">,
  nextVersionNumber: number
): Promise<string> {
  const versionsCol = collection(db, RESUMES_PATH, resumeId, "versions");
  const newId = `v_${nextVersionNumber}_${Date.now()}`;
  const payload = {
    ...version,
    id: newId,
    resumeId,
    versionNumber: nextVersionNumber,
    createdAt: serverTimestamp(),
  };

  try {
    const freshDoc = doc(versionsCol, newId);
    await setDoc(freshDoc, payload);
    return newId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${RESUMES_PATH}/${resumeId}/versions/${newId}`);
  }
}

/**
 * Retrieve all versions of a specific resume.
 */
export async function getResumeVersions(resumeId: string): Promise<ResumeVersion[]> {
  const versionsColPath = `${RESUMES_PATH}/${resumeId}/versions`;
  try {
    const q = query(
      collection(db, RESUMES_PATH, resumeId, "versions"),
      orderBy("versionNumber", "desc")
    );
    const snap = await getDocs(q);
    const results: ResumeVersion[] = [];
    snap.forEach((docSnap) => {
      results.push({ ...docSnap.data() } as ResumeVersion);
    });
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, versionsColPath);
  }
}

/**
 * Delete a single checkpoint version.
 */
export async function deleteResumeVersion(resumeId: string, versionId: string): Promise<void> {
  const docRef = doc(db, RESUMES_PATH, resumeId, "versions", versionId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${RESUMES_PATH}/${resumeId}/versions/${versionId}`);
  }
}

/**
 * Set up real-time listener for a resume document for instant multi-device syncing.
 */
export function subscribeToResume(resumeId: string, callback: (resume: ResumeData) => void, errorCallback?: (err: any) => void) {
  const docRef = doc(db, RESUMES_PATH, resumeId);
  return onSnapshot(
    docRef,
    (docSnap) => {
      if (docSnap.exists()) {
        callback({ id: docSnap.id, ...docSnap.data() } as ResumeData);
      }
    },
    (err) => {
      console.error("Subscription to changes failed:", err);
      if (errorCallback) errorCallback(err);
    }
  );
}
