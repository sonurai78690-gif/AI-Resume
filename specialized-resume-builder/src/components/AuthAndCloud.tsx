import React, { useState, useEffect } from "react";
import { ResumeData, ResumeVersion } from "../types";
import { 
  isFirebaseConfigured, signInWithGoogle, signInWithGitHub, logoutUser, auth, db,
  OperationType, handleFirestoreError 
} from "../lib/firebase";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { 
  collection, doc, getDocs, setDoc, query, where, deleteDoc, orderBy, writeBatch 
} from "firebase/firestore";
import { 
  Cloud, CloudOff, LogIn, LogOut, FileText, Plus, Copy, Trash2, 
  History, RotateCcw, Save, ShieldAlert, CheckCircle2, User as UserIcon
} from "lucide-react";

interface AuthAndCloudProps {
  currentResume: ResumeData;
  onSelectResume: (resume: ResumeData) => void;
  onSaveCloudStatus: (status: "syncing" | "saved" | "local" | "error") => void;
  syncTrigger: number; // Increment changes to force remote sync
}

export default function AuthAndCloud({ 
  currentResume, 
  onSelectResume, 
  onSaveCloudStatus,
  syncTrigger
}: AuthAndCloudProps) {
  const [user, setUser] = useState<any>(null);
  const [resumes, setResumes] = useState<ResumeData[]>([]);
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [versionNote, setVersionNote] = useState<string>("");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Authenticated State Handler
  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        if (firebaseUser) {
          setUser(firebaseUser);
          onSaveCloudStatus("saved");
          loadResumes(firebaseUser.uid);
        } else {
          setUser(null);
          onSaveCloudStatus("local");
          loadLocalResumes();
        }
      });
      return () => unsubscribe();
    } else {
      loadLocalResumes();
    }
  }, []);

  // Force Save to Firestore when syncTrigger changes, debouncing is done in parent App
  useEffect(() => {
    if (syncTrigger > 0) {
      triggerSaveResume(currentResume);
    }
  }, [syncTrigger]);

  const showMsg = (text: string, type: "success" | "error" = "success") => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 4000);
  };

  // Cloud Loader
  const loadResumes = async (userId: string) => {
    if (!isFirebaseConfigured || !db) return;
    setLoading(true);
    const path = "resumes";
    try {
      const q = query(collection(db, path), where("userId", "==", userId));
      const querySnapshot = await getDocs(q);
      const fetched: ResumeData[] = [];
      querySnapshot.forEach((doc) => {
        fetched.push(doc.data() as ResumeData);
      });
      setResumes(fetched);
      if (fetched.length > 0) {
        // If loaded first time, load active version backups
        const active = fetched.find(r => r.id === currentResume.id) || fetched[0];
        loadVersions(active.id);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    } finally {
      setLoading(false);
    }
  };

  // Local Storage Loader fallback
  const loadLocalResumes = () => {
    const raw = localStorage.getItem("resume_builder_list");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as ResumeData[];
        setResumes(parsed);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const saveLocalResumes = (list: ResumeData[]) => {
    localStorage.setItem("resume_builder_list", JSON.stringify(list));
    setResumes(list);
  };

  // Save / Update Resume
  const triggerSaveResume = async (resume: ResumeData) => {
    onSaveCloudStatus("syncing");
    if (isFirebaseConfigured && user) {
      const path = `resumes/${resume.id}`;
      try {
        const itemToSave = {
          ...resume,
          userId: user.uid,
          updatedAt: new Date().toISOString()
        };
        await setDoc(doc(db, "resumes", resume.id), itemToSave);
        onSaveCloudStatus("saved");
        
        // Refresh items list
        setResumes(prev => {
          const idx = prev.findIndex(r => r.id === resume.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = itemToSave;
            return copy;
          }
          return [...prev, itemToSave];
        });
      } catch (err) {
        onSaveCloudStatus("error");
        console.error(err);
      }
    } else {
      // Offline Local Mode save
      onSaveCloudStatus("local");
      const currentListStr = localStorage.getItem("resume_builder_list");
      let currentList: ResumeData[] = currentListStr ? JSON.parse(currentListStr) : [];
      
      const toSave = { ...resume, userId: "local-user" };
      const idx = currentList.findIndex(r => r.id === resume.id);
      if (idx >= 0) {
        currentList[idx] = toSave;
      } else {
        currentList.push(toSave);
      }
      saveLocalResumes(currentList);
    }
  };

  // Create New Blank Resume Design
  const handleCreateNew = () => {
    const newId = "resume-" + Math.random().toString(36).substring(2, 9);
    const newResume: ResumeData = {
      id: newId,
      userId: user ? user.uid : "local-user",
      title: `Untitled Design (${resumes.length + 1})`,
      templateId: "chic",
      themeColor: "#0d9488",
      layoutOrder: ["personalInfo", "summary", "experience", "education", "projects", "skills"],
      personalInfo: {
        fullName: "",
        title: "",
        email: "",
        phone: "",
        website: "",
        location: "",
        summary: ""
      },
      experience: [],
      education: [],
      skills: [],
      projects: []
    };

    triggerSaveResume(newResume);
    onSelectResume(newResume);
    showMsg("Created a new specialized blank canvas template!");
  };

  // Duplicate current resume
  const handleDuplicate = () => {
    const newId = "clone-" + Math.random().toString(36).substring(2, 9);
    const cloned: ResumeData = {
      ...currentResume,
      id: newId,
      title: `${currentResume.title} (Copy)`
    };
    triggerSaveResume(cloned);
    onSelectResume(cloned);
    showMsg("Successfully duplicated the selected layout!");
  };

  // Delete resume
  const handleDeleteResume = async (id: string) => {
    if (resumes.length <= 1) {
      showMsg("Cannot delete the only remaining resume design.", "error");
      return;
    }
    
    if (isFirebaseConfigured && user) {
      try {
        await deleteDoc(doc(db, "resumes", id));
        setResumes(prev => prev.filter(r => r.id !== id));
        showMsg("Deleted design from Cloud storage!");
      } catch (err) {
        console.error(err);
      }
    } else {
      const updated = resumes.filter(r => r.id !== id);
      saveLocalResumes(updated);
      showMsg("Deleted design from Local storage!");
    }

    if (currentResume.id === id) {
      const remaining = resumes.filter(r => r.id !== id);
      if (remaining.length > 0) {
        onSelectResume(remaining[0]);
      }
    }
  };

  // -- HISTORICAL BACKUP VERSION CHECKPOINTS --
  const loadVersions = async (resumeId: string) => {
    if (!isFirebaseConfigured || !db || !user) {
      // Local checkpoint versions loader
      const raw = localStorage.getItem(`versions_${resumeId}`);
      if (raw) {
        setVersions(JSON.parse(raw));
      } else {
        setVersions([]);
      }
      return;
    }
    
    const path = `resumes/${resumeId}/versions`;
    try {
      const q = query(collection(db, "resumes", resumeId, "versions"));
      const querySnapshot = await getDocs(q);
      const fetched: ResumeVersion[] = [];
      querySnapshot.forEach((doc) => {
        fetched.push(doc.data() as ResumeVersion);
      });
      // Sort desc by versionNumber
      fetched.sort((a, b) => b.versionNumber - a.versionNumber);
      setVersions(fetched);
    } catch (err) {
      console.warn("Could not query versions directly. This is normal if they do not exist.", err);
    }
  };

  useEffect(() => {
    loadVersions(currentResume.id);
  }, [currentResume.id]);

  // Create recovery backup checkpoint
  const handleSaveVersion = async () => {
    const nextVerNum = versions.length > 0 ? Math.max(...versions.map(v => v.versionNumber)) + 1 : 1;
    const noteText = versionNote.trim() || `Backup Checkpoint v${nextVerNum}`;
    
    const verId = "ver-" + Math.random().toString(36).substring(2, 9);
    const newVersion: ResumeVersion = {
      id: verId,
      resumeId: currentResume.id,
      versionNumber: nextVerNum,
      note: noteText,
      title: currentResume.title,
      templateId: currentResume.templateId,
      themeColor: currentResume.themeColor,
      layoutOrder: currentResume.layoutOrder,
      personalInfo: currentResume.personalInfo,
      experience: currentResume.experience,
      education: currentResume.education,
      skills: currentResume.skills,
      projects: currentResume.projects,
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured && user) {
      try {
        await setDoc(doc(db, "resumes", currentResume.id, "versions", verId), newVersion);
        setVersions(prev => [newVersion, ...prev]);
        setVersionNote("");
        showMsg(`Created Cloud Version Checkpoint #${nextVerNum}!`);
      } catch (err) {
        console.error(err);
        showMsg("Could not write backup to Cloud.", "error");
      }
    } else {
      // Local Backup
      const updated = [newVersion, ...versions];
      localStorage.setItem(`versions_${currentResume.id}`, JSON.stringify(updated));
      setVersions(updated);
      setVersionNote("");
      showMsg(`Created Local Version Checkpoint #${nextVerNum}!`);
    }
  };

  // Restore history version
  const handleRestoreVersion = (ver: ResumeVersion) => {
    const restored: ResumeData = {
      id: ver.resumeId,
      userId: user ? user.uid : "local-user",
      title: `${ver.title} (Restored #${ver.versionNumber})`,
      templateId: ver.templateId,
      themeColor: ver.themeColor,
      layoutOrder: ver.layoutOrder,
      personalInfo: ver.personalInfo,
      experience: ver.experience,
      education: ver.education,
      skills: ver.skills,
      projects: ver.projects
    };
    onSelectResume(restored);
    triggerSaveResume(restored);
    showMsg(`Successfully loaded Checkpoint #${ver.versionNumber}!`);
  };

  // Social Signin Handlers
  const handleLoginGoogle = async () => {
    try {
      await signInWithGoogle();
      showMsg("Logged in successfully with Google auth!");
    } catch (e: any) {
      alert("Social auth error: " + e.message);
    }
  };

  const handleLoginGitHub = async () => {
    try {
      await signInWithGitHub();
      showMsg("Logged in successfully with GitHub auth!");
    } catch (e: any) {
      alert("Social auth error: " + e.message);
    }
  };

  // Simulated Login helper during offline/placeholder modes
  const handleSimulatedLogin = (provider: "google" | "github") => {
    const dummyUser = {
      uid: "simulated-user-123",
      displayName: "Demo Developer",
      email: "demo.developer@sandbox.com",
      emailVerified: true,
      providerData: [{ providerId: provider }]
    };
    setUser(dummyUser);
    onSaveCloudStatus("saved");
    showMsg(`Simulated ${provider === "google" ? "Google" : "GitHub"} developer login in Sandbox!`);
  };

  return (
    <div id="cloud-and-versions-panel" className="space-y-5 bg-white p-5 rounded-xl border border-gray-100 shadow-sm text-left">
      
      {/* Cloud & Authentication Badge */}
      <div className="border-b pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
            {user ? (
              <span className="flex items-center gap-1.5 text-emerald-600">
                <Cloud className="w-4 h-4" /> Cloud Account Connected
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-gray-500">
                <CloudOff className="w-4 h-4" /> Editing Offline Mode
              </span>
            )}
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            {user ? `Logged in as: ${user.email || "User"}` : "Sign in to save and synchronize CVs across your devices."}
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={async () => {
              if (isFirebaseConfigured) {
                await logoutUser();
              } else {
                setUser(null);
                onSaveCloudStatus("local");
              }
              showMsg("Logged out. Saving back locally.");
            }}
            className="flex items-center gap-1.5 border border-red-200 text-red-600 hover:bg-red-50 text-xs px-3 py-1.5 rounded-lg transition-colors font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" /> Log Out
          </button>
        ) : (
          <div className="flex gap-2">
            {isFirebaseConfigured ? (
              <>
                <button
                  type="button"
                  onClick={handleLoginGoogle}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign in (Google)
                </button>
                <button
                  type="button"
                  onClick={handleLoginGitHub}
                  className="bg-gray-800 hover:bg-gray-900 text-white text-xs px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign in (GitHub)
                </button>
              </>
            ) : (
              // Simulated Buttons during term approvals so everything is completely testable
              <div className="flex flex-col gap-1 w-full sm:w-auto">
                <span className="text-[10px] text-gray-400 font-medium self-end">Demo sandbox sign in:</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSimulatedLogin("google")}
                    className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-[11px] px-2.5 py-1.5 rounded-md font-bold hover:shadow-sm"
                  >
                    Google Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulatedLogin("github")}
                    className="bg-gray-800 text-white text-[11px] px-2.5 py-1.5 rounded-md font-bold hover:shadow-sm"
                  >
                    GitHub Demo
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {msg && (
        <div className={`p-2.5 rounded-lg text-xs flex items-center gap-1.5 ${msg.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg.text}</span>
        </div>
      )}

      {/* Grid: Resume Layout Selector & Checkpoints History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* Document Selector Column */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Saved Documents</h4>
            <button
              type="button"
              onClick={handleCreateNew}
              className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Blank Design
            </button>
          </div>

          <div className="max-h-[160px] overflow-y-auto space-y-2 pr-1 scrollbar-thin">
            {resumes.map((r) => (
              <div 
                key={r.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors ${r.id === currentResume.id ? "bg-blue-50/40 border-blue-200" : "bg-white border-gray-100 hover:border-gray-300"}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectResume(r)}
                  className="flex items-center gap-2 flex-1 text-left"
                >
                  <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                  <div className="truncate">
                    <div className="text-xs font-bold text-gray-800 truncate">{r.title || "Untitled Resume"}</div>
                    <div className="text-[10px] text-gray-400 font-mono truncate">{r.personalInfo.fullName || "Draft empty outline"}</div>
                  </div>
                </button>

                <div className="flex items-center gap-1 ml-2">
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    className="p-1 hover:text-blue-600 text-gray-400 transition-colors"
                    title="Duplicate design"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteResume(r.id)}
                    className="p-1 hover:text-red-500 text-gray-400 transition-colors"
                    title="Delete document"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* History Recovery Backups */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Version History & Backups</h4>
          
          <div className="flex gap-2">
            <input
              type="text"
              value={versionNote}
              onChange={(e) => setVersionNote(e.target.value)}
              placeholder="e.g., Before adding Experience section..."
              className="flex-1 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveVersion}
              className="bg-blue-50 text-blue-600 hover:bg-blue-100 font-semibold rounded-lg px-3 text-xs flex items-center gap-1 transition-colors shrank-0"
              title="Create Checkpoint Snapshot"
            >
              <Save className="w-3.5 h-3.5" /> Backup
            </button>
          </div>

          <div className="max-h-[120px] overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
            {versions.map((v) => (
              <div 
                key={v.id} 
                className="flex justify-between items-center p-2 rounded-lg bg-gray-50/50 border border-gray-100 text-[11px]"
              >
                <div className="truncate flex-1 pr-2">
                  <span className="font-semibold text-blue-600 font-mono mr-1">#{v.versionNumber}</span>
                  <span className="font-medium text-gray-700">{v.note}</span>
                  <div className="text-[9px] text-gray-400 font-mono">
                    {new Date(v.createdAt).toLocaleTimeString()} — {v.templateId} template
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestoreVersion(v)}
                  className="flex items-center gap-0.5 text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-[10px] font-bold"
                  title="Overwrites current draft state"
                >
                  <RotateCcw className="w-3 h-3" /> Restore
                </button>
              </div>
            ))}
            {versions.length === 0 && (
              <div className="text-center py-5 text-gray-400 font-medium text-[11px] bg-gray-50/20 border border-dashed rounded-lg">
                No checkpoints found for this document. Save a backup copy above!
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
