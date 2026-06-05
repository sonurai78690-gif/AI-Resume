import React, { useState, useEffect, useRef } from "react";
import {
  LayoutTemplate,
  User,
  Briefcase,
  GraduationCap,
  FolderGit2,
  Plus,
  Trash2,
  Sparkles,
  MoveUp,
  MoveDown,
  Download,
  Save,
  Cloud,
  History,
  Palette,
  LogOut,
  RefreshCw,
  FileText,
  Check,
  Globe,
  Mail,
  Phone,
  MapPin,
  Maximize2,
  Link,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon
} from "lucide-react";
import {
  signInWithPopup,
  GoogleAuthProvider,
  GithubAuthProvider,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser
} from "firebase/auth";
import { auth } from "./firebase";
import {
  saveResume,
  deleteResume,
  getUserResumes,
  createResumeVersion,
  getResumeVersions,
  subscribeToResume,
  deleteResumeVersion
} from "./firebaseService";
import { ResumeData, ResumeVersion, ExperienceItem, EducationItem, ProjectItem } from "./types";
import { TEMPLATES, THEME_COLORS, DEFAULT_RESUME } from "./data/templates";

export default function App() {
  // Theme state with local persistence
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem("local_resume_builder_dark_mode") === "true";
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("local_resume_builder_dark_mode", "true");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("local_resume_builder_dark_mode", "false");
    }
  }, [darkMode]);

  // Current active resume state
  const [resume, setResume] = useState<ResumeData>(() => {
    const saved = localStorage.getItem("local_resume_builder_draft");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return { ...DEFAULT_RESUME };
      }
    }
    return { ...DEFAULT_RESUME };
  });

  // User auth state
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Workspace controls state
  const [activeTab, setActiveTab] = useState<"fields" | "styles" | "ai" | "versions">("fields");
  const [reorderEnabled, setReorderEnabled] = useState<boolean>(false);
  const [sectionHighlight, setSectionHighlight] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>("personal");
  
  // AI Panel states
  const [generationPrompt, setGenerationPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [polishTarget, setPolishTarget] = useState<{ type: string; fieldId: string; currentText: string } | null>(null);
  const [polishPrompt, setPolishPrompt] = useState("");
  const [polishResult, setPolishResult] = useState("");

  // Firebase persistence states
  const [userResumes, setUserResumes] = useState<ResumeData[]>([]);
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [checkpointNote, setCheckpointNote] = useState("");
  const [saveStatus, setSaveStatus] = useState<"synced" | "saving" | "unsaved" | "local">("local");
  const [docSelectOpen, setDocSelectOpen] = useState(false);

  // New item draft states
  const [newSkill, setNewSkill] = useState("");

  // Print scaling factor for visual fitting on screen
  const [previewScale, setPreviewScale] = useState<number>(0.9);

  // Mobile active tab view: "edit" or "preview"
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");

  // Zoom scaling on mobile or container resize
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    
    const handleResize = () => {
      if (!containerRef.current) return;
      const containerWidth = containerRef.current.getBoundingClientRect().width;
      const isMobile = window.innerWidth < 1024; // lg cutoff
      
      if (isMobile && containerWidth > 0) {
        // Fit 210mm (approx 794px) plus some padding safely
        const targetWidth = 840; 
        const calculatedScale = Math.max(0.3, Math.min(1.0, containerWidth / targetWidth));
        setPreviewScale(calculatedScale);
      }
    };

    // Run on initial calculation
    handleResize();
    
    // Add event listener
    window.addEventListener("resize", handleResize);
    
    // Retry with delay
    const timer = setTimeout(handleResize, 150);
    
    return () => {
      window.removeEventListener("resize", handleResize);
      clearTimeout(timer);
    };
  }, [mobileView]);

  // Register state persistence locally
  useEffect(() => {
    if (!user) {
      localStorage.setItem("local_resume_builder_draft", JSON.stringify(resume));
      setSaveStatus("local");
    } else {
      setSaveStatus("unsaved");
    }
  }, [resume, user]);

  // Handle Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        setSaveStatus("synced");
        // Pull resumes and setup sync
        await refreshUserData(currentUser.uid);
      } else {
        // Logged out
        setUserResumes([]);
        setVersions([]);
        setSaveStatus("local");
      }
    });
    return () => unsubscribe();
  }, []);

  // Set up Firebase Realtime Subscription if working online
  useEffect(() => {
    if (user && resume.id && resume.id !== "default-resume") {
      const unsub = subscribeToResume(resume.id, (syncedDoc) => {
        // To prevent looping updates, merge safely or skip if local stamp is identical
        setResume(prev => {
          if (JSON.stringify(prev) !== JSON.stringify(syncedDoc)) {
            return syncedDoc;
          }
          return prev;
        });
        setSaveStatus("synced");
      });
      return () => unsub();
    }
  }, [user, resume.id]);

  // Auto-Save sync to Firestore
  useEffect(() => {
    if (!user || resume.id === "default-resume") return;

    setSaveStatus("saving");
    const delayDebounce = setTimeout(async () => {
      try {
        const cloudResume = {
          ...resume,
          userId: user.uid
        };
        await saveResume(cloudResume);
        setSaveStatus("synced");
      } catch (err) {
        setSaveStatus("unsaved");
        console.error("Autosave triggered error:", err);
      }
    }, 2000); // 2 second delay debounce for typing

    return () => clearTimeout(delayDebounce);
  }, [resume, user]);

  // Load versions whenever resume ID changes
  useEffect(() => {
    if (user && resume.id && resume.id !== "default-resume") {
      getResumeVersions(resume.id)
        .then(res => setVersions(res))
        .catch(err => console.error("Could not fetch checkpoint versions:", err));
    } else {
      setVersions([]);
    }
  }, [resume.id, user]);

  // Fetch resumes from server
  const refreshUserData = async (uid: string) => {
    try {
      const cloudResumes = await getUserResumes(uid);
      setUserResumes(cloudResumes);
      if (cloudResumes.length > 0) {
        // Auto select first cloud saved resume if currently default
        setResume((current) => {
          if (current.id === "default-resume") {
            return cloudResumes[0];
          }
          return current;
        });
      }
    } catch (e) {
      console.error("Error refreshing cloud templates:", e);
    }
  };

  // Auth Operations
  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      if (result.user) {
        // Upgrade temporary offline work if any
        if (resume.id === "default-resume") {
          const uniqueId = `cv_${Date.now()}`;
          const upgraded = {
            ...resume,
            id: uniqueId,
            userId: result.user.uid,
            title: resume.title === "Professional CV" ? `${result.user.displayName || "My"} Resume` : resume.title
          };
          setResume(upgraded);
          await saveResume(upgraded);
        }
        await refreshUserData(result.user.uid);
      }
    } catch (err) {
      console.error("Google authentication error:", err);
      alert("Authentication via Google failed. Please verify configurations.");
    }
  };

  const handleGithubLogin = async () => {
    try {
      const provider = new GithubAuthProvider();
      const result = await signInWithPopup(auth, provider);
      if (result.user) {
        if (resume.id === "default-resume") {
          const uniqueId = `cv_${Date.now()}`;
          const upgraded = {
            ...resume,
            id: uniqueId,
            userId: result.user.uid,
            title: resume.title === "Professional CV" ? `${result.user.displayName || "My"} Resume` : resume.title
          };
          setResume(upgraded);
          await saveResume(upgraded);
        }
        await refreshUserData(result.user.uid);
      }
    } catch (err) {
      console.error("GitHub auth failed. Ensure GitHub provider is configured in Firebase server console.", err);
      alert("Github Login error. Have you enabled the GitHub sign-in provider inside your Firebase Project Dashboard?");
    }
  };

  const handleLogout = async () => {
    if (confirm("Are you sure you want to sign out? Your latest cloud changes exist in safe sync.")) {
      await signOut(auth);
      // Reset layout state to standard
      setResume({ ...DEFAULT_RESUME });
    }
  };

  // Document management (create new / select document to work on)
  const handleCreateNewDocument = async () => {
    const freshId = `cv_${Date.now()}`;
    const fresh: ResumeData = {
      id: freshId,
      userId: user?.uid || "local-user",
      title: "Untitled Resume Design",
      templateId: "modern",
      themeColor: "#1e3a8a",
      layoutOrder: ["personalInfo", "summary", "experience", "education", "projects", "skills"],
      personalInfo: {
        fullName: user?.displayName || "Your Name",
        title: "Target Position Title",
        email: user?.email || "your.email@example.com",
        phone: "+1 (555) 000-0000",
        website: "linkedin.com/in/username",
        location: "City, Country",
        summary: "Enthusiastic and results-driven professional dynamic summary. Fill in credentials of your focus areas."
      },
      experience: [],
      education: [],
      skills: ["Analytical Skills", "Effective Communication"],
      projects: []
    };

    setResume(fresh);
    if (user) {
      await saveResume(fresh);
      await refreshUserData(user.uid);
    }
    setActiveTab("fields");
    setExpandedSection("personal");
  };

  const handleChooseResume = (doc: ResumeData) => {
    setResume(doc);
    setDocSelectOpen(false);
  };

  const handleDeleteCurrentResume = async (id: string) => {
    if (!user) return;
    if (confirm("Are you sure you want to delete this resume design from the cloud permanently? This cannot be undone.")) {
      await deleteResume(id);
      const remaining = userResumes.filter(r => r.id !== id);
      setUserResumes(remaining);
      if (remaining.length > 0) {
        setResume(remaining[0]);
      } else {
        // fallback to standard template
        setResume({ ...DEFAULT_RESUME, id: "default-resume" });
      }
    }
  };

  // Section highlight navigation triggers
  const handleSectionSelect = (sectionId: string) => {
    setSectionHighlight(sectionId);
    setActiveTab("fields");
    setExpandedSection(sectionId);
    
    // Auto clear highlight outline after brief animation focus
    setTimeout(() => {
      setSectionHighlight(null);
    }, 2000);

    // Dynamic scroll container element view focusing
    const el = document.getElementById(`form-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  // Fields update functions
  const updatePersonalInfo = (field: keyof typeof resume.personalInfo, val: string) => {
    setResume(prev => ({
      ...prev,
      personalInfo: {
        ...prev.personalInfo,
        [field]: val
      }
    }));
  };

  const addExperience = () => {
    const newItem: ExperienceItem = {
      id: `exp_${Date.now()}`,
      company: "Company Name",
      role: "Position / Title",
      startDate: "2024-01",
      endDate: "Present",
      current: true,
      description: "Implemented custom interfaces maximizing client interaction speeds.\nSlashed response bottlenecks by integrating structured data models.",
      location: "City, State"
    };

    setResume(prev => ({
      ...prev,
      experience: [...prev.experience, newItem]
    }));
  };

  const updateExperience = (index: number, updatedItem: Partial<ExperienceItem>) => {
    setResume(prev => {
      const updatedList = [...prev.experience];
      updatedList[index] = { ...updatedList[index], ...updatedItem };
      return { ...prev, experience: updatedList };
    });
  };

  const removeExperience = (index: number) => {
    setResume(prev => {
      const updatedList = [...prev.experience];
      updatedList.splice(index, 1);
      return { ...prev, experience: updatedList };
    });
  };

  const addEducation = () => {
    const newItem: EducationItem = {
      id: `edu_${Date.now()}`,
      school: "Institution / University",
      degree: "Degree / Diploma",
      fieldOfStudy: "Field of Study",
      startDate: "2020-09",
      endDate: "2024-06",
      description: "Graduated with honors. Key coursework covered algorithmic foundations.",
      location: "City, State"
    };

    setResume(prev => ({
      ...prev,
      education: [...prev.education, newItem]
    }));
  };

  const updateEducation = (index: number, updatedItem: Partial<EducationItem>) => {
    setResume(prev => {
      const updatedList = [...prev.education];
      updatedList[index] = { ...updatedList[index], ...updatedItem };
      return { ...prev, education: updatedList };
    });
  };

  const removeEducation = (index: number) => {
    setResume(prev => {
      const updatedList = [...prev.education];
      updatedList.splice(index, 1);
      return { ...prev, education: updatedList };
    });
  };

  const addProject = () => {
    const newItem: ProjectItem = {
      id: `proj_${Date.now()}`,
      name: "Project Title",
      description: "Built high-performance deployment strategies with real-time feedback elements.",
      url: "github.com/username/project",
      technologies: "React, Firebase, Tailwind"
    };

    setResume(prev => ({
      ...prev,
      projects: [...prev.projects, newItem]
    }));
  };

  const updateProject = (index: number, updatedItem: Partial<ProjectItem>) => {
    setResume(prev => {
      const updatedList = [...prev.projects];
      updatedList[index] = { ...updatedList[index], ...updatedItem };
      return { ...prev, projects: updatedList };
    });
  };

  const removeProject = (index: number) => {
    setResume(prev => {
      const updatedList = [...prev.projects];
      updatedList.splice(index, 1);
      return { ...prev, projects: updatedList };
    });
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkill.trim()) return;
    if (resume.skills.includes(newSkill.trim())) {
      setNewSkill("");
      return;
    }
    setResume(prev => ({
      ...prev,
      skills: [...prev.skills, newSkill.trim()]
    }));
    setNewSkill("");
  };

  const handleRemoveSkill = (tag: string) => {
    setResume(prev => ({
      ...prev,
      skills: prev.skills.filter(s => s !== tag)
    }));
  };

  // Reorder layouts order (HTML5 Drag and Drop logic & Upwards/Downwards click controls)
  const moveLayoutSection = (index: number, direction: "up" | "down") => {
    const order = [...resume.layoutOrder];
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= order.length) return;

    // Swap positions
    const temp = order[index];
    order[index] = order[targetIdx];
    order[targetIdx] = temp;

    setResume(prev => ({ ...prev, layoutOrder: order }));
  };

  // Drag Drop reorder
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    const order = [...resume.layoutOrder];
    const draggedItem = order[draggedIndex];
    
    // Shift item inside list array
    order.splice(draggedIndex, 1);
    order.splice(index, 0, draggedItem);
    
    setDraggedIndex(index);
    setResume(prev => ({ ...prev, layoutOrder: order }));
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  // AI Generation Trigger
  const handleAIGenerateFullResume = async () => {
    if (!generationPrompt.trim()) {
      setAiError("Please type a description of your career, skills, and background.");
      return;
    }

    setAiLoading(true);
    setAiError(null);

    try {
      const response = await fetch("/api/gemini/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: generationPrompt,
          mode: "fullResume"
        })
      });

      if (!response.ok) {
        throw new Error("Failure contacting our server generation service.");
      }

      const data = await response.ok ? await response.json() : null;

      if (!data || !data.result) {
        throw new Error("AI service did not return any readable result.");
      }

      let parsedResult: any = null;
      let rawText = data.result.trim();

      // Clean out markdown code wraps if present
      if (rawText.startsWith("```")) {
        // Strip leading line
        rawText = rawText.replace(/^```(json)?\n/, "");
        // Strip trailing mark
        rawText = rawText.replace(/\n```$/, "");
        rawText = rawText.trim();
      }

      try {
        parsedResult = JSON.parse(rawText);
      } catch (jsonErr) {
        console.warn("Retrying regex extraction due to initial raw JSON parsing failure", rawText);
        const match = rawText.match(/\{[\s\S]*\}/);
        if (match) {
          parsedResult = JSON.parse(match[0]);
        } else {
          throw new Error("Unable to clean-extract strict JSON format from the response payload.");
        }
      }

      // Format items with reliable IDs
      const formattedExperience = (parsedResult.experience || []).map((item: any, idx: number) => ({
        id: `ai_exp_${idx}_${Date.now()}`,
        company: item.company || "",
        role: item.role || "",
        startDate: item.startDate || "",
        endDate: item.endDate || "Present",
        current: !!item.current,
        description: item.description || "",
        location: item.location || ""
      }));

      const formattedEducation = (parsedResult.education || []).map((item: any, idx: number) => ({
        id: `ai_edu_${idx}_${Date.now()}`,
        school: item.school || "",
        degree: item.degree || "",
        fieldOfStudy: item.fieldOfStudy || "",
        startDate: item.startDate || "",
        endDate: item.endDate || "",
        description: item.description || "",
        location: item.location || ""
      }));

      const formattedProjects = (parsedResult.projects || []).map((item: any, idx: number) => ({
        id: `ai_proj_${idx}_${Date.now()}`,
        name: item.name || "",
        description: item.description || "",
        url: item.url || "",
        technologies: item.technologies || ""
      }));

      // Apply to State
      setResume(prev => ({
        ...prev,
        title: parsedResult.title || `AI Generated: ${parsedResult.personalInfo?.fullName || "Resume"}`,
        personalInfo: {
          fullName: parsedResult.personalInfo?.fullName || prev.personalInfo.fullName,
          email: parsedResult.personalInfo?.email || prev.personalInfo.email,
          phone: parsedResult.personalInfo?.phone || prev.personalInfo.phone,
          website: parsedResult.personalInfo?.website || prev.personalInfo.website,
          location: parsedResult.personalInfo?.location || prev.personalInfo.location,
          title: parsedResult.personalInfo?.title || prev.personalInfo.title,
          summary: parsedResult.personalInfo?.summary || prev.personalInfo.summary
        },
        experience: formattedExperience,
        education: formattedEducation,
        skills: parsedResult.skills || prev.skills,
        projects: formattedProjects
      }));

      alert("AI successfully generated your custom specialist layout! View the live preview sheet.");
      setGenerationPrompt("");
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || "Something went wrong during generation. Try phrasing your prompt with explicit details.");
    } finally {
      setAiLoading(false);
    }
  };

  // AI Bullet polisher launcher
  const configurePolisher = (type: string, fieldId: string, currentText: string) => {
    setPolishTarget({ type, fieldId, currentText });
    setPolishPrompt(`Refine and optimize this bullet to feature active posture, high-impact action verbs, and quantitative metrics (e.g. enhanced throughput, scaled efficiency, or dollar values saved):\n\n"${currentText}"`);
    setPolishResult("");
    setActiveTab("ai");
  };

  const handleApplyPolish = () => {
    if (!polishTarget) return;

    if (polishTarget.type === "summary") {
      updatePersonalInfo("summary", polishResult);
    } else if (polishTarget.type === "experience") {
      const idx = resume.experience.findIndex(e => e.id === polishTarget.fieldId);
      if (idx !== -1) {
        updateExperience(idx, { description: polishResult });
      }
    } else if (polishTarget.type === "education") {
      const idx = resume.education.findIndex(e => e.id === polishTarget.fieldId);
      if (idx !== -1) {
        updateEducation(idx, { description: polishResult });
      }
    } else if (polishTarget.type === "project") {
      const idx = resume.projects.findIndex(e => e.id === polishTarget.fieldId);
      if (idx !== -1) {
        updateProject(idx, { description: polishResult });
      }
    }

    setPolishTarget(null);
    setPolishResult("");
    setActiveTab("fields");
    alert("Polished content applied to your resume successfully!");
  };

  const handlePolishBullet = async () => {
    if (!polishPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/gemini/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: polishPrompt,
          mode: "polishBullet"
        })
      });

      if (!res.ok) throw new Error("Could not connect to the polishing microservice.");
      const data = await res.json();
      setPolishResult(data.result);
    } catch (err: any) {
      setAiError(err.message || "Failed to polish text. Check servers.");
    } finally {
      setAiLoading(false);
    }
  };

  // Checkpointing Revisions
  const handleCreateSnapshot = async () => {
    if (!user) {
      alert("Sign in via Google or GitHub to create and restore historical backup snapshots in cloud storage.");
      return;
    }
    if (!checkpointNote.trim()) {
      alert("Please specify a revision note (e.g., 'With updated AWS specs' or 'Tailored for Google Application')");
      return;
    }

    try {
      const nextNum = (versions.length > 0 ? Math.max(...versions.map(v => v.versionNumber)) : 0) + 1;
      const snapshot: Omit<ResumeVersion, "id" | "createdAt" | "versionNumber"> = {
        resumeId: resume.id,
        note: checkpointNote,
        title: resume.title,
        templateId: resume.templateId,
        themeColor: resume.themeColor,
        layoutOrder: resume.layoutOrder,
        personalInfo: resume.personalInfo,
        experience: resume.experience,
        education: resume.education,
        skills: resume.skills,
        projects: resume.projects
      };

      await createResumeVersion(resume.id, snapshot, nextNum);
      const newHistory = await getResumeVersions(resume.id);
      setVersions(newHistory);
      setCheckpointNote("");
      alert("Checkpoint Version snapcreated successfully in cloud records!");
    } catch (err) {
      console.error(err);
      alert("Failed creating cloud snapshot.");
    }
  };

  const handleRestoreVersion = (v: ResumeVersion) => {
    if (confirm(`Are you sure you want to restore Version ${v.versionNumber} ("${v.note}")? This will replace your current active draft.`)) {
      setResume({
        id: v.resumeId,
        userId: user?.uid || "local-user",
        title: v.title,
        templateId: v.templateId,
        themeColor: v.themeColor,
        layoutOrder: v.layoutOrder,
        personalInfo: v.personalInfo,
        experience: v.experience,
        education: v.education,
        skills: v.skills,
        projects: v.projects
      });
      alert(`Restored Checkpoint Version ${v.versionNumber}!`);
    }
  };

  const handleDeleteVersionItem = async (vId: string) => {
    if (confirm("Delete this checkpoint version? This cannot be undone.")) {
      try {
        await deleteResumeVersion(resume.id, vId);
        setVersions(prev => prev.filter(v => v.id !== vId));
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Print trigger
  const triggerPrintPDF = () => {
    // Standard prompt instructing users how to generate perfect PDFs
    const note = "We are launching the standard system printer. For a stunning vector PDF:\n\n1. Set destination to 'Save as PDF'.\n2. Toggle ON 'Background graphics' inside the Print details settings.\n3. Turn OFF headers and footers.\n4. Ensure alignment is clean.";
    alert(note);
    window.print();
  };

  // Dynamic layout component elements helper
  const renderTemplateSection = (sec: string) => {
    switch (sec) {
      case "personalInfo":
        return null; // Rendered explicitly as header in different template alignments
      
      case "summary":
        if (!resume.personalInfo.summary) return null;
        return (
          <div
            key="summary"
            id="prev-summary"
            onClick={() => handleSectionSelect("personal")}
            className="group relative cursor-pointer hover:bg-slate-50 p-2 rounded transition-colors"
          >
            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[10px] px-1.5 py-0.5 rounded transition">
              Click to Edit Summary
            </div>
            {resume.templateId !== "chic" && (
              <h3
                className="text-xs uppercase tracking-wider font-semibold mb-2 border-b pb-1"
                style={{ color: resume.themeColor, borderColor: `${resume.themeColor}33` }}
              >
                Executive Summary
              </h3>
            )}
            <p className={`text-slate-700 text-xs leading-relaxed ${resume.templateId === "chic" ? "font-serif italic text-center text-slate-600 max-w-lg mx-auto" : ""}`}>
              {resume.personalInfo.summary}
            </p>
          </div>
        );

      case "experience":
        if (resume.experience.length === 0) return null;
        return (
          <div
            key="experience"
            id="prev-experience"
            onClick={() => handleSectionSelect("work")}
            className="group relative cursor-pointer hover:bg-slate-50 p-2 rounded transition-colors"
          >
            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[10px] px-1.5 py-0.5 rounded transition">
              Click to Edit Experience
            </div>
            <h3
              className="text-xs uppercase tracking-wider font-semibold mb-3 border-b pb-1"
              style={{ color: resume.themeColor, borderColor: `${resume.themeColor}33` }}
            >
              Professional Experience
            </h3>
            <div className="space-y-4">
              {resume.experience.map((exp) => (
                <div key={exp.id} className="text-xs">
                  <div className="flex justify-between items-baseline mb-1">
                    <div>
                      <strong className="text-slate-900 text-xs">{exp.role}</strong>
                      <span className="text-slate-500 mx-1.5">|</span>
                      <span className="text-slate-700 font-medium">{exp.company}</span>
                    </div>
                    <div className="text-slate-500 text-[11px] font-medium shrink-0">
                      {exp.startDate} — {exp.current ? "Present" : exp.endDate}
                    </div>
                  </div>
                  {exp.location && (
                    <div className="text-slate-500 text-[11px] italic mb-1.5 flex items-center">
                      <MapPin className="w-2.5 h-2.5 mr-1" /> {exp.location}
                    </div>
                  )}
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 text-[11px] leading-relaxed">
                    {exp.description.split("\n").filter(line => line.trim()).map((line, i) => (
                      <li key={i}>{line.replace(/^-\s*/, "")}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        );

      case "education":
        if (resume.education.length === 0) return null;
        return (
          <div
            key="education"
            id="prev-education"
            onClick={() => handleSectionSelect("education")}
            className="group relative cursor-pointer hover:bg-slate-50 p-2 rounded transition-colors"
          >
            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[10px] px-1.5 py-0.5 rounded transition">
              Click to Edit Academics
            </div>
            <h3
              className="text-xs uppercase tracking-wider font-semibold mb-3 border-b pb-1"
              style={{ color: resume.themeColor, borderColor: `${resume.themeColor}33` }}
            >
              Education & Credentials
            </h3>
            <div className="space-y-3">
              {resume.education.map((edu) => (
                <div key={edu.id} className="text-xs">
                  <div className="flex justify-between items-baseline">
                    <div>
                      <strong className="text-slate-900">{edu.degree}</strong>
                      {edu.fieldOfStudy && <span> in {edu.fieldOfStudy}</span>}
                    </div>
                    <div className="text-slate-500 text-[11px] shrink-0">
                      {edu.startDate} — {edu.endDate}
                    </div>
                  </div>
                  <div className="flex justify-between text-slate-600 text-[11px] italic mt-0.5">
                    <span>{edu.school}{edu.location ? `, ${edu.location}` : ""}</span>
                  </div>
                  {edu.description && (
                    <p className="text-slate-500 text-[11px] mt-1 leading-relaxed">{edu.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        );

      case "projects":
        if (resume.projects.length === 0) return null;
        return (
          <div
            key="projects"
            id="prev-projects"
            onClick={() => handleSectionSelect("projects")}
            className="group relative cursor-pointer hover:bg-slate-50 p-2 rounded transition-colors"
          >
            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[10px] px-1.5 py-0.5 rounded transition">
              Click to Edit Projects
            </div>
            <h3
              className="text-xs uppercase tracking-wider font-semibold mb-3 border-b pb-1"
              style={{ color: resume.themeColor, borderColor: `${resume.themeColor}33` }}
            >
              Technical & Creative Projects
            </h3>
            <div className="space-y-3">
              {resume.projects.map((proj) => (
                <div key={proj.id} className="text-xs">
                  <div className="flex justify-between items-baseline mb-1">
                    <strong className="text-slate-900 text-xs flex items-center">
                      {proj.name}
                      {proj.url && (
                        <span className="text-slate-400 font-normal text-[10px] ml-2 flex items-center">
                          <Link className="w-2.5 h-2.5 mr-0.5 inline" /> {proj.url}
                        </span>
                      )}
                    </strong>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed mb-1">{proj.description}</p>
                  {proj.technologies && (
                    <div className="text-slate-500 text-[10px] font-mono leading-none">
                      <span className="font-semibold text-slate-700">Technologies:</span> {proj.technologies}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );

      case "skills":
        if (resume.skills.length === 0) return null;
        return (
          <div
            key="skills"
            id="prev-skills"
            onClick={() => handleSectionSelect("skills")}
            className="group relative cursor-pointer hover:bg-slate-50 p-2 rounded transition-colors"
          >
            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[10px] px-1.5 py-0.5 rounded transition">
              Click to Edit Skills
            </div>
            <h3
              className="text-xs uppercase tracking-wider font-semibold mb-2.5 border-b pb-1"
              style={{ color: resume.themeColor, borderColor: `${resume.themeColor}33` }}
            >
              Core Expertise
            </h3>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {resume.skills.map((skill, index) => (
                <span
                  key={index}
                  className="px-2 py-0.5 rounded text-[10px] font-medium"
                  style={{
                    backgroundColor: `${resume.themeColor}12`,
                    color: resume.themeColor,
                    border: `1px solid ${resume.themeColor}22`
                  }}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div id="main-frame" className="min-h-screen bg-slate-50 flex flex-col text-slate-800 print:bg-white print:h-auto">
      
      {/* Visual Header Panel / Control Navigation */}
      <header className="bg-[#0f71db] border-b border-[#0d5fb9] px-3 py-2.5 sm:px-6 sm:py-3.5 flex justify-between items-center shrink-0 print:hidden shadow-md">
        <div className="flex items-center space-x-2 sm:space-x-3.5">
          <div className="bg-white text-[#0f71db] p-1.5 sm:p-2 rounded-lg flex items-center justify-center">
            <LayoutTemplate className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#00f5ab]" />
          </div>
          <div>
            <h1 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
              <span className="hidden xs:inline">Specialized </span>Resume Builder
            </h1>
            <p className="text-[10px] text-[#00f5ab] font-mono font-bold hidden sm:block">
              ✦ Professional Layout Engine
            </p>
          </div>
        </div>

        {/* Sync Indicator and active document selector */}
        <div className="flex items-center space-x-1.5 sm:space-x-4">
          {/* Light/Dark mode toggle button */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-1.5 sm:p-2 rounded-lg border border-blue-400/40 text-blue-100 hover:bg-blue-600/30 hover:text-white transition-colors cursor-pointer flex items-center justify-center shrink-0"
            title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            id="theme-toggle-button"
            aria-label="Toggle visual theme mode"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#00f5ab]" />
            )}
          </button>

          <div className="relative">
            <button
              onClick={() => user && setDocSelectOpen(!docSelectOpen)}
              className={`px-2 py-1 sm:px-3 sm:py-1.5 border border-blue-400/40 text-white rounded-md text-xs font-semibold flex items-center space-x-1 hover:bg-blue-600/30 transition-colors ${user ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
              title={user ? "Switch designs online" : "Sign in to save multiple documents in cloud storage"}
            >
              <FileText className="w-3.5 h-3.5 text-blue-200" />
              <span className="truncate max-w-[60px] sm:max-w-[150px]">{resume.title || "Local cv template"}</span>
              {user && <span className="text-[10px] bg-blue-700 text-[#00f5ab] px-1 py-0.5 rounded hidden sm:inline ml-1">Switch</span>}
            </button>

            {docSelectOpen && (
              <div className="absolute right-0 mt-1 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-2 z-50 text-xs text-slate-800 dark:text-slate-150">
                <div className="px-3 py-1 border-b border-slate-100 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300 flex justify-between items-center">
                  <span>Your Cloud Documents</span>
                  <button onClick={handleCreateNewDocument} className="text-blue-600 dark:text-[#00f5ab] hover:underline font-semibold text-[11px]">
                    + Add New
                  </button>
                </div>
                {userResumes.map(r => (
                   <div key={r.id} className="flex hover:bg-slate-50 dark:hover:bg-slate-700 px-3 py-1.5 justify-between items-center">
                     <button
                       onClick={() => handleChooseResume(r)}
                       className="text-left font-medium text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-[#00f5ab] truncate flex-1"
                     >
                      {r.title}
                     </button>
                    <button
                      onClick={() => handleDeleteCurrentResume(r.id)}
                      className="text-slate-400 hover:text-red-500 shrink-0 ml-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {userResumes.length === 0 && (
                  <div className="px-3 py-2.5 text-slate-400 italic text-center">
                    No documents created yet.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Synchronized status badges */}
          <div className="flex items-center space-x-1.5 text-xs font-semibold px-2 py-1 sm:px-2.5 sm:py-1 rounded-full bg-blue-800/40 text-blue-100 border border-blue-400/20">
            {saveStatus === "synced" && (
              <>
                <Cloud className="w-3.5 h-3.5 text-[#00f5ab]" />
                <span className="text-[10px] sm:text-[11px] text-[#00f5ab] font-bold hidden sm:inline">Synced</span>
              </>
            )}
            {saveStatus === "saving" && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-blue-200 animate-spin" />
                <span className="text-[10px] sm:text-[11px] text-blue-200 font-bold hidden sm:inline">Saving...</span>
              </>
            )}
            {saveStatus === "unsaved" && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="text-[10px] sm:text-[11px] text-amber-200 font-bold hidden sm:inline">Pending</span>
              </>
            )}
            {saveStatus === "local" && (
              <>
                <Cloud className="w-3.5 h-3.5 text-blue-300" />
                <span className="text-[10px] sm:text-[11px] text-blue-200 font-bold hidden sm:inline">Draft Mode</span>
              </>
            )}
          </div>

          {/* User auth state section */}
          {authLoading ? (
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-blue-400/40 animate-pulse bg-blue-800/40" />
          ) : user ? (
            <div className="flex items-center space-x-2 sm:space-x-3 pl-2 sm:pl-3 border-l border-blue-400/30">
              <div className="text-right hidden md:block">
                <p className="text-xs font-bold text-white truncate max-w-[120px]">
                  {user.displayName || "Online Designer"}
                </p>
                <p className="text-[9px] text-blue-200 font-mono truncate max-w-[120px]">
                  {user.email}
                </p>
              </div>
              {user.photoURL ? (
                <img src={user.photoURL} alt="Avatar" className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-blue-400/40 object-cover shrink-0" />
              ) : (
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#00f5ab] text-blue-900 text-xs font-bold flex items-center justify-center border border-blue-400/20 shrink-0">
                  {user.displayName ? user.displayName.slice(0, 2).toUpperCase() : "US"}
                </div>
              )}
              <button
                onClick={handleLogout}
                className="p-1 sm:p-1.5 rounded bg-blue-850/40 text-blue-200 hover:text-red-300 hover:bg-blue-800/60 transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-1 sm:space-x-2 pl-2 sm:pl-3 border-l border-blue-400/30">
              <button
                onClick={handleGoogleLogin}
                className="bg-[#00f5ab] hover:bg-[#00d795] text-[#051c33] text-[10px] sm:text-[11px] px-2 sm:px-3 py-1 rounded sm:rounded-md font-extrabold transition-all flex items-center space-x-1 shadow-sm cursor-pointer"
              >
                <span>Google</span>
              </button>
              <button
                onClick={handleGithubLogin}
                className="bg-transparent text-white border border-blue-400/40 text-[10px] sm:text-[11px] px-2 sm:px-3 py-1 rounded sm:rounded-md font-bold hover:bg-blue-600/40 transition-colors flex items-center space-x-1 shadow-sm cursor-pointer"
              >
                <span>GitHub</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Workspace split */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden print:overflow-visible print:block print:h-auto">
        
        {/* LEFT PANEL: INPUT FIELDS & CONTROL PARAMS */}
        <aside className={`w-full lg:w-105 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0 print:hidden ${mobileView === "edit" ? "flex h-full" : "hidden lg:flex"}`}>
          
          {/* Action Tabs Header */}
          <div className="grid grid-cols-4 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold shrink-0">
            <button
              onClick={() => setActiveTab("fields")}
              className={`py-3 text-center border-b-2 flex flex-col items-center justify-center space-y-1 transition-all ${
                activeTab === "fields"
                  ? "border-brand-blue text-brand-blue bg-blue-50/20 dark:border-brand-mint dark:text-brand-mint dark:bg-brand-mint/5"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <User className="w-4 h-4" />
              <span>Resume</span>
            </button>
            <button
              onClick={() => setActiveTab("styles")}
              className={`py-3 text-center border-b-2 flex flex-col items-center justify-center space-y-1 transition-all ${
                activeTab === "styles"
                  ? "border-brand-blue text-brand-blue bg-blue-50/20 dark:border-brand-mint dark:text-brand-mint dark:bg-brand-mint/5"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>Theme</span>
            </button>
            <button
              onClick={() => setActiveTab("ai")}
              className={`py-3 text-center border-b-2 flex flex-col items-center justify-center space-y-1 transition-all relative ${
                activeTab === "ai"
                  ? "border-brand-blue text-brand-blue bg-blue-50/20 dark:border-brand-mint dark:text-brand-mint dark:bg-brand-mint/5"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Sparkles className="w-4 h-4 text-emerald-500 animate-pulse" />
              <span>AI Wizard</span>
            </button>
            <button
              onClick={() => setActiveTab("versions")}
              className={`py-3 text-center border-b-2 flex flex-col items-center justify-center space-y-1 transition-all ${
                activeTab === "versions"
                  ? "border-brand-blue text-brand-blue bg-blue-50/20 dark:border-brand-mint dark:text-brand-mint dark:bg-brand-mint/5"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <History className="w-4 h-4" />
              <span>Versions</span>
            </button>
          </div>

          {/* Tab View Container */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            
            {/* TAB 1: FIELDS & INPUT DETAILS */}
            {activeTab === "fields" && (
              <div className="space-y-4">
                
                 {/* Visual order of re-arrangable blocks */}
                 <div className="bg-slate-50/70 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                   <div className="flex items-center justify-between mb-1.5">
                     <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                       🔄 Section Reordering
                     </span>
                     <button
                       onClick={() => setReorderEnabled(!reorderEnabled)}
                       className={`px-3 py-1 text-[10px] font-bold uppercase rounded-md cursor-pointer transition-all duration-200 shrink-0 border ${
                         reorderEnabled
                           ? "bg-brand-blue/15 text-brand-blue dark:text-brand-mint border-brand-blue/30 dark:border-brand-mint/30 hover:bg-brand-blue/20"
                           : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-750"
                       }`}
                       id="reorder-toggle-btn"
                     >
                       {reorderEnabled ? "Enabled" : "Disabled"}
                     </button>
                   </div>
                   
                   {reorderEnabled && (
                     <>
                       <div className="space-y-1.5 mt-2 transition-all">
                         {resume.layoutOrder.map((section, index) => {
                           const readableNames: Record<string, string> = {
                             personalInfo: "👤 Contact Header (locked)",
                             summary: "📝 Executive Summary",
                             experience: "💼 Professional Experience",
                             education: "🎓 Academic History",
                             projects: "🔬 Technical Projects",
                             skills: "⚙️ Core Skills and Tags"
                           };
                           const val = readableNames[section] || section;
                           const isHeader = section === "personalInfo";
 
                           return (
                             <div
                               key={section}
                               draggable={!isHeader}
                               onDragStart={(e) => !isHeader && handleDragStart(e, index)}
                               onDragOver={(e) => !isHeader && handleDragOver(e, index)}
                               onDragEnd={handleDragEnd}
                               className={`flex items-center justify-between text-xs p-2 rounded-md border text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 shadow-xs select-none transition-transform ${isHeader ? "border-dashed border-slate-200 dark:border-slate-750 bg-slate-100 dark:bg-slate-800/50 opacity-60" : "cursor-grab active:cursor-grabbing border-slate-200 dark:border-slate-850 hover:border-slate-400 dark:hover:border-slate-700"}`}
                             >
                               <div className="flex items-center space-x-1.5 truncate">
                                 {!isHeader && (
                                   <span className="text-slate-400 dark:text-slate-500 text-sm font-semibold inline-block shrink-0 px-0.5">
                                     ☰
                                   </span>
                                 )}
                                 <span className="font-semibold truncate text-[11px]">{val}</span>
                               </div>
                               {!isHeader && (
                                 <div className="flex items-center space-x-1 bg-slate-50 dark:bg-slate-800 py-0.5 px-1 rounded border border-slate-100 dark:border-slate-800">
                                   <button
                                     disabled={index <= 1} // Index 0 is personalInfo
                                     onClick={() => moveLayoutSection(index, "up")}
                                     className="p-0.5 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                                   >
                                     <MoveUp className="w-3 h-3" />
                                   </button>
                                   <button
                                     disabled={index >= resume.layoutOrder.length - 1}
                                     onClick={() => moveLayoutSection(index, "down")}
                                     className="p-0.5 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                                   >
                                     <MoveDown className="w-3 h-3" />
                                   </button>
                                 </div>
                               )}
                             </div>
                           );
                         })}
                       </div>
                       <p className="text-[10px] text-slate-400 mt-2 font-mono italic">
                         * Drag sections to change layout order live, or use up/down arrows.
                       </p>
                     </>
                   )}
                </div>

                {/* Form Sections */}
                <div className="space-y-2">
                  
                  {/* Part A: Resume Metadata */}
                  <div className="bg-white border rounded-lg overflow-hidden border-slate-200 shadow-xs">
                    <button
                      onClick={() => setExpandedSection(expandedSection === "meta" ? null : "meta")}
                      className="w-full text-left font-bold text-xs uppercase px-4 py-3 bg-slate-50 flex justify-between items-center"
                    >
                      <span>📎 Design and Document Title</span>
                      {expandedSection === "meta" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {expandedSection === "meta" && (
                      <div className="p-4 space-y-3.5">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Document Title</label>
                          <input
                            type="text"
                            value={resume.title}
                            onChange={(e) => setResume(prev => ({ ...prev, title: e.target.value }))}
                            className="w-full text-xs px-3 py-2 border rounded border-slate-200 focus:outline-slate-900"
                            placeholder="e.g. Alexis - Full Stack Web Architect"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Part 1: Personal Contact particulars */}
                  <div
                    id="form-personal"
                    className={`bg-white border rounded-lg overflow-hidden transition-all shadow-xs ${sectionHighlight === "personal" ? "ring-2 ring-brand-blue dark:ring-brand-mint" : "border-slate-200"}`}
                  >
                    <button
                      onClick={() => setExpandedSection(expandedSection === "personal" ? null : "personal")}
                      className="w-full text-left font-bold text-xs uppercase px-4 py-3 bg-slate-50 flex justify-between items-center"
                    >
                      <span>👤 Contact particulars</span>
                      {expandedSection === "personal" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {expandedSection === "personal" && (
                      <div className="p-4 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Full Name</label>
                            <input
                              type="text"
                              value={resume.personalInfo.fullName}
                              onChange={(e) => updatePersonalInfo("fullName", e.target.value)}
                              className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Target Job Title</label>
                            <input
                              type="text"
                              value={resume.personalInfo.title}
                              onChange={(e) => updatePersonalInfo("title", e.target.value)}
                              className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Email Address</label>
                            <input
                              type="email"
                              value={resume.personalInfo.email}
                              onChange={(e) => updatePersonalInfo("email", e.target.value)}
                              className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Phone Number</label>
                            <input
                              type="text"
                              value={resume.personalInfo.phone}
                              onChange={(e) => updatePersonalInfo("phone", e.target.value)}
                              className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Portfolio / Link</label>
                            <input
                              type="text"
                              value={resume.personalInfo.website}
                              onChange={(e) => updatePersonalInfo("website", e.target.value)}
                              className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                              placeholder="github.com/alex"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Location</label>
                            <input
                              type="text"
                              value={resume.personalInfo.location}
                              onChange={(e) => updatePersonalInfo("location", e.target.value)}
                              className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-baseline">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Executive Summary</label>
                            <button
                              onClick={() => configurePolisher("summary", "summary", resume.personalInfo.summary)}
                              className="text-[10px] text-brand-blue dark:text-brand-mint hover:underline flex items-center font-bold"
                            >
                              <Sparkles className="w-2.5 h-2.5 mr-0.5" /> AI Polish Summary
                            </button>
                          </div>
                          <textarea
                            rows={3}
                            value={resume.personalInfo.summary}
                            onChange={(e) => updatePersonalInfo("summary", e.target.value)}
                            className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Part 2: Work History list */}
                  <div
                    id="form-work"
                    className={`bg-white border rounded-lg overflow-hidden transition-all shadow-xs ${sectionHighlight === "work" ? "ring-2 ring-brand-blue dark:ring-brand-mint" : "border-slate-200"}`}
                  >
                    <button
                      onClick={() => setExpandedSection(expandedSection === "work" ? null : "work")}
                      className="w-full text-left font-bold text-xs uppercase px-4 py-3 bg-slate-50 flex justify-between items-center"
                    >
                      <span>💼 Professional Experience ({resume.experience.length})</span>
                      {expandedSection === "work" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {expandedSection === "work" && (
                      <div className="p-4 space-y-4">
                        {resume.experience.map((exp, idx) => (
                          <div key={exp.id} className="p-3 border border-slate-100 rounded-lg bg-slate-50/50 space-y-2 relative">
                            <button
                              onClick={() => removeExperience(idx)}
                              className="absolute top-2 right-2 text-slate-300 hover:text-red-600 p-1"
                              title="Delete position entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Role / Title</label>
                                <input
                                  type="text"
                                  value={exp.role}
                                  onChange={(e) => updateExperience(idx, { role: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Company Name</label>
                                <input
                                  type="text"
                                  value={exp.company}
                                  onChange={(e) => updateExperience(idx, { company: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Start Date</label>
                                <input
                                  type="text"
                                  value={exp.startDate}
                                  onChange={(e) => updateExperience(idx, { startDate: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                  placeholder="YYYY-MM"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">End Date</label>
                                <input
                                  type="text"
                                  value={exp.endDate}
                                  onChange={(e) => updateExperience(idx, { endDate: e.target.value, current: e.target.value.toLowerCase() === "present" })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                  placeholder="YYYY-MM or Present"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[9px] font-bold text-slate-500 uppercase">Location</label>
                              <input
                                type="text"
                                value={exp.location}
                                onChange={(e) => updateExperience(idx, { location: e.target.value })}
                                className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between items-baseline mb-0.5">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Bullet Achievements</label>
                                <button
                                  onClick={() => configurePolisher("experience", exp.id, exp.description)}
                                  className="text-[9px] text-brand-blue dark:text-brand-mint hover:underline flex items-center font-bold"
                                >
                                  <Sparkles className="w-2.5 h-2.5 mr-0.5" /> AI Polish Bullets
                                </button>
                              </div>
                              <textarea
                                rows={3}
                                value={exp.description}
                                onChange={(e) => updateExperience(idx, { description: e.target.value })}
                                className="w-full text-[11px] px-2 py-1 border rounded border-slate-200 bg-white font-mono"
                                placeholder="Write bullet points separated by new lines"
                              />
                            </div>
                          </div>
                        ))}
                        <button
                          onClick={addExperience}
                          className="w-full border border-dashed border-slate-200 text-slate-600 hover:border-slate-800 hover:text-slate-900 py-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Work Experience</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Part 3: Education */}
                  <div
                    id="form-education"
                    className={`bg-white border rounded-lg overflow-hidden transition-all shadow-xs ${sectionHighlight === "education" ? "ring-2 ring-brand-blue dark:ring-brand-mint" : "border-slate-200"}`}
                  >
                    <button
                      onClick={() => setExpandedSection(expandedSection === "education" ? null : "education")}
                      className="w-full text-left font-bold text-xs uppercase px-4 py-3 bg-slate-50 flex justify-between items-center"
                    >
                      <span>🎓 Academic Credentials ({resume.education.length})</span>
                      {expandedSection === "education" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {expandedSection === "education" && (
                      <div className="p-4 space-y-4">
                        {resume.education.map((edu, idx) => (
                          <div key={edu.id} className="p-3 border border-slate-100 rounded-lg bg-slate-50/50 space-y-2 relative">
                            <button
                              onClick={() => removeEducation(idx)}
                              className="absolute top-2 right-2 text-slate-300 hover:text-red-600 p-1"
                              title="Delete education entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Degree</label>
                                <input
                                  type="text"
                                  value={edu.degree}
                                  onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                  placeholder="e.g. B.S. Cognitive Science"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">School / College</label>
                                <input
                                  type="text"
                                  value={edu.school}
                                  onChange={(e) => updateEducation(idx, { school: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Start Date</label>
                                <input
                                  type="text"
                                  value={edu.startDate}
                                  onChange={(e) => updateEducation(idx, { startDate: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                  placeholder="YYYY"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Graduate Date</label>
                                <input
                                  type="text"
                                  value={edu.endDate}
                                  onChange={(e) => updateEducation(idx, { endDate: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                  placeholder="YYYY"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Field of Study</label>
                                <input
                                  type="text"
                                  value={edu.fieldOfStudy}
                                  onChange={(e) => updateEducation(idx, { fieldOfStudy: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Location</label>
                                <input
                                  type="text"
                                  value={edu.location}
                                  onChange={(e) => updateEducation(idx, { location: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[9px] font-bold text-slate-500 uppercase">Brief Description / Accolades</label>
                              <input
                                type="text"
                                value={edu.description}
                                onChange={(e) => updateEducation(idx, { description: e.target.value })}
                                className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                placeholder="Honors, Thesis titles"
                              />
                            </div>
                          </div>
                        ))}
                        <button
                          onClick={addEducation}
                          className="w-full border border-dashed border-slate-200 text-slate-600 hover:border-slate-800 hover:text-slate-900 py-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Academic Line</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Part 4: Projects */}
                  <div
                    id="form-projects"
                    className={`bg-white border rounded-lg overflow-hidden transition-all shadow-xs ${sectionHighlight === "projects" ? "ring-2 ring-brand-blue dark:ring-brand-mint" : "border-slate-200"}`}
                  >
                    <button
                      onClick={() => setExpandedSection(expandedSection === "projects" ? null : "projects")}
                      className="w-full text-left font-bold text-xs uppercase px-4 py-3 bg-slate-50 flex justify-between items-center"
                    >
                      <span>🔬 Projects & Contributions ({resume.projects.length})</span>
                      {expandedSection === "projects" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {expandedSection === "projects" && (
                      <div className="p-4 space-y-4">
                        {resume.projects.map((proj, idx) => (
                          <div key={proj.id} className="p-3 border border-slate-100 rounded-lg bg-slate-50/50 space-y-2 relative">
                            <button
                              onClick={() => removeProject(idx)}
                              className="absolute top-2 right-2 text-slate-300 hover:text-red-600 p-1"
                              title="Delete project entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Project Name</label>
                                <input
                                  type="text"
                                  value={proj.name}
                                  onChange={(e) => updateProject(idx, { name: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-bold text-slate-500 uppercase">URL / Showcase Link</label>
                                <input
                                  type="text"
                                  value={proj.url}
                                  onChange={(e) => updateProject(idx, { url: e.target.value })}
                                  className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                  placeholder="github.com/..."
                                />
                              </div>
                            </div>

                            <div>
                              <div className="flex justify-between items-baseline mb-0.5">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Task Description</label>
                                <button
                                  onClick={() => configurePolisher("project", proj.id, proj.description)}
                                  className="text-[9px] text-brand-blue dark:text-brand-mint hover:underline flex items-center font-bold"
                                >
                                  <Sparkles className="w-2.5 h-2.5 mr-0.5" /> AI Polish Project Description
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                value={proj.description}
                                onChange={(e) => updateProject(idx, { description: e.target.value })}
                                className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                              />
                            </div>

                            <div>
                              <label className="text-[9px] font-bold text-slate-500 uppercase">Technologies Utilized</label>
                              <input
                                type="text"
                                value={proj.technologies}
                                onChange={(e) => updateProject(idx, { technologies: e.target.value })}
                                className="w-full text-xs px-2 py-1 border rounded border-slate-200 bg-white"
                                placeholder="Elasticsearch, Rust, WebAssembly"
                              />
                            </div>
                          </div>
                        ))}
                        <button
                          onClick={addProject}
                          className="w-full border border-dashed border-slate-200 text-slate-600 hover:border-slate-800 hover:text-slate-900 py-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Project Block</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Part 5: Skill Tags */}
                  <div
                    id="form-skills"
                    className={`bg-white border rounded-lg overflow-hidden transition-all shadow-xs ${sectionHighlight === "skills" ? "ring-2 ring-brand-blue dark:ring-brand-mint" : "border-slate-200"}`}
                  >
                    <button
                      onClick={() => setExpandedSection(expandedSection === "skills" ? null : "skills")}
                      className="w-full text-left font-bold text-xs uppercase px-4 py-3 bg-slate-50 flex justify-between items-center"
                    >
                      <span>⚙️ Skills and Keyword Tags ({resume.skills.length})</span>
                      {expandedSection === "skills" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {expandedSection === "skills" && (
                      <div className="p-4 space-y-3">
                        <form onSubmit={handleAddSkill} className="flex space-x-2">
                          <input
                            type="text"
                            value={newSkill}
                            onChange={(e) => setNewSkill(e.target.value)}
                            placeholder="Add skill tag (e.g., Kubernetes)"
                            className="flex-1 text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-900"
                          />
                          <button
                            type="submit"
                            className="bg-slate-900 text-white text-xs px-3.5 py-1.5 rounded font-bold hover:bg-slate-800 transition"
                          >
                            Add
                          </button>
                        </form>

                        <div className="flex flex-wrap gap-1.5 bg-slate-50/50 p-2.5 rounded-lg border border-slate-100 min-h-[60px]">
                          {resume.skills.map((skill) => (
                            <span
                              key={skill}
                              className="px-2.5 py-1 text-[11px] bg-slate-200 hover:bg-red-50 text-slate-800 rounded font-medium flex items-center space-x-1 transition cursor-pointer group"
                              onClick={() => handleRemoveSkill(skill)}
                              title="Click to remove tag"
                            >
                              <span>{skill}</span>
                              <span className="text-slate-400 group-hover:text-red-700 text-[10px] font-bold">×</span>
                            </span>
                          ))}
                          {resume.skills.length === 0 && (
                            <span className="text-slate-400 text-xs italic p-1">No tags registered. Add some above.</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                </div>
              </div>
            )}

            {/* TAB 2: STYLES, SPACING, AND THEMES */}
            {activeTab === "styles" && (
              <div className="space-y-5">
                
                {/* Choose Layout Template */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Choose Layout Template Style
                  </span>
                  <div className="grid grid-cols-2 gap-3.5">
                    {TEMPLATES.map((tmpl) => (
                      <button
                        key={tmpl.id}
                        onClick={() => setResume(prev => ({ ...prev, templateId: tmpl.id }))}
                        className={`p-3.5 border text-left rounded-lg transition-all flex flex-col justify-between ${resume.templateId === tmpl.id ? "border-slate-900 ring-1 ring-slate-900 bg-slate-50" : "border-slate-200 bg-white hover:border-slate-300"}`}
                      >
                        <div className="flex justify-between items-start w-full mb-1">
                          <span className="text-xs font-bold text-slate-900 block">{tmpl.name}</span>
                          <span className={`w-6 h-6 rounded flex items-center justify-center font-bold text-[10px] text-white shrink-0 ${resume.templateId === tmpl.id ? "bg-slate-900" : "bg-slate-300"}`}>
                            {tmpl.thumbnail}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 leading-normal">{tmpl.description}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Accent Palette Hues */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Accent Color Profile
                  </span>
                  <div className="grid grid-cols-7 gap-1.5 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    {THEME_COLORS.map((col) => (
                      <button
                        key={col.value}
                        onClick={() => setResume(prev => ({ ...prev, themeColor: col.value }))}
                        className="w-full aspect-square rounded-full flex items-center justify-center relative transition hover:scale-110 active:scale-95"
                        style={{ backgroundColor: col.value }}
                        title={col.name}
                      >
                        {resume.themeColor === col.value && (
                          <Check className="w-4.5 h-4.5 text-white stroke-[3.5] drop-shadow-sm" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Zoom factor adjusters for fitting */}
                <div className="space-y-2.5">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Adjust Preview Sheet Dimension Factor
                  </span>
                  <div className="flex items-center justify-between space-x-3 bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-xs font-mono font-bold text-slate-600">Zoom: {Math.round(previewScale * 100)}%</span>
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => setPreviewScale(p => Math.max(0.5, p - 0.05))}
                        className="px-2 py-1 bg-slate-100 text-xs font-mono font-bold rounded text-slate-700 hover:bg-slate-200 shrink-0"
                      >
                        -
                      </button>
                      <button
                        onClick={() => setPreviewScale(0.9)}
                        className="px-2 py-1 bg-slate-100 text-[10px] rounded text-slate-600 hover:bg-slate-200 shrink-0"
                      >
                        Reset Fit
                      </button>
                      <button
                        onClick={() => setPreviewScale(p => Math.min(1.4, p + 0.05))}
                        className="px-2 py-1 bg-slate-100 text-xs font-mono font-bold rounded text-slate-700 hover:bg-slate-200 shrink-0"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs text-slate-500">
                  <strong className="text-slate-800 block mb-1">💡 Professional Printing Guidelines</strong>
                  Each styling preset maps to standard typographic scale algorithms:
                  <ul className="list-disc pl-4 space-y-1 mt-1 text-[11px]">
                    <li><strong>Modern Professional</strong> utilizes clean Inter with double column details.</li>
                    <li><strong>Minimalist Chic</strong> incorporates elegant Playfair Serif and centered titles.</li>
                    <li><strong>Technical Compact</strong> uses JetBrains monospaced markers for extreme high-density.</li>
                  </ul>
                </div>

              </div>
            )}

            {/* TAB 3: AI RESUME GENERATOR MAGIC */}
            {activeTab === "ai" && (
              <div className="space-y-4">
                
                {/* AI full generator wizard */}
                <div className="bg-gradient-to-br from-blue-50/50 to-emerald-50/50 dark:from-blue-950/25 dark:to-emerald-950/25 p-4 rounded-xl border border-blue-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center space-x-1.5 text-xs text-blue-900 dark:text-blue-100 font-bold">
                    <Sparkles className="w-4 h-4 text-emerald-500 animate-spin" />
                    <span>Expert AI Resume Builder Wizard</span>
                  </div>
                  
                  <p className="text-[11px] text-slate-600 dark:text-slate-350 leading-relaxed">
                    Provide a brief sketch of your professional target, experience highlights, and technical expertise. 
                    Gemini AI will synthesize a completely formatted, professional CV with impressive accomplishments and standard descriptors.
                  </p>

                  <textarea
                    rows={4}
                    value={generationPrompt}
                    onChange={(e) => setGenerationPrompt(e.target.value)}
                    placeholder="e.g. Alexis, 6 years experience in Cloud systems at AWS and NetApp. Expert in Kubernetes clusters, Golang, and CI/CD pipelines. Transitioning to platform engineering."
                    className="w-full text-xs p-3 border rounded bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-750 focus:outline-blue-500"
                  />

                  {aiError && (
                    <div className="p-2.5 rounded bg-red-50 text-red-800 border border-red-100 text-[11px] leading-relaxed">
                      {aiError}
                    </div>
                  )}

                  <button
                    onClick={handleAIGenerateFullResume}
                    disabled={aiLoading}
                    className="w-full bg-gradient-to-r from-brand-blue to-brand-mint text-[#051c33] font-extrabold hover:opacity-90 py-2.5 rounded-lg text-xs transition flex items-center justify-center space-x-1.5 shadow-md disabled:opacity-40 cursor-pointer"
                  >
                    {aiLoading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Synthesizing Specialist Profile...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI Generate Complete Resume</span>
                      </>
                    )}
                  </button>
                  <p className="text-[9px] text-slate-400 italic font-mono">
                    ⚠️ Generating a full resume will replace your current editor draft state entirely. Please save a version snapshot if you wish to preserve it.
                  </p>
                </div>

                {/* Section Specific Polisher */}
                {polishTarget ? (
                  <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-3">
                    <div className="flex justify-between items-center text-xs border-b pb-1">
                      <span className="font-bold text-slate-800">✨ Selected Area Bullet Polisher</span>
                      <button onClick={() => setPolishTarget(null)} className="text-slate-400 hover:text-slate-600 font-bold">×</button>
                    </div>

                    <div className="text-[10px] text-slate-500 whitespace-pre-wrap leading-relaxed bg-white p-2 border rounded">
                      <strong className="block text-slate-700 mb-0.5">Original text:</strong>
                      "{polishTarget.currentText}"
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-600 block">Polish Instruction / Context</label>
                      <textarea
                        rows={2}
                        value={polishPrompt}
                        onChange={(e) => setPolishPrompt(e.target.value)}
                        className="w-full text-xs p-2 border rounded bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:outline-blue-500"
                      />
                    </div>

                    <button
                      onClick={handlePolishBullet}
                      disabled={aiLoading}
                      className="w-full bg-brand-blue hover:bg-brand-blue-dark text-white text-xs py-1.5 rounded font-bold transition flex items-center justify-center space-x-1 cursor-pointer"
                    >
                      {aiLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <span>Refine / Streamline</span>}
                    </button>

                    {polishResult && (
                      <div className="space-y-2">
                        <div className="p-2.5 bg-emerald-50/75 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                          <strong className="block text-emerald-800 dark:text-emerald-300 mb-0.5">Gemini Recommended Polish:</strong>
                          {polishResult}
                        </div>
                        <button
                          onClick={handleApplyPolish}
                          className="w-full bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs py-1.5 rounded font-bold transition flex items-center justify-center space-x-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 mr-1 text-brand-mint" /> Apply Polish to Fields
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs text-slate-500 text-center py-6">
                    <Sparkles className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                    Select the <strong>"AI Polish"</strong> link beside resume summary or work accomplishment blocks to refine specific sentences here!
                  </div>
                )}

              </div>
            )}

            {/* TAB 4: CLOUD VERSIONING BACKUPS */}
            {activeTab === "versions" && (
              <div className="space-y-4">
                
                {/* Cloud Save Controls */}
                {user ? (
                  <div className="bg-white border rounded-lg border-slate-200 p-4 space-y-3 shadow-xs">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      📷 Save Draft Revision Checkpoint
                    </span>
                    
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Saves a historical milestone checkpoint in cloud storage, enabling quick revision switching of layout presets, tailored targets, or content types.
                    </p>

                    <div className="space-y-2">
                      <input
                        type="text"
                        value={checkpointNote}
                        onChange={(e) => setCheckpointNote(e.target.value)}
                        placeholder="e.g. Tailored for Tech Lead role"
                        className="w-full text-xs px-3 py-1.5 border rounded border-slate-200 focus:outline-slate-950"
                      />
                      <button
                        onClick={handleCreateSnapshot}
                        className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs py-2 rounded-lg font-bold transition flex items-center justify-center space-x-1 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5 text-teal-400" />
                        <span>Save Version Snapshot</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-50 rounded-lg p-3.5 border border-amber-100 text-xs text-amber-900 space-y-2">
                    <History className="w-5 h-5 text-amber-700" />
                    <strong>Sign In Required for Revision Snapshots</strong>
                    <p className="text-[11px] text-amber-800/80 leading-normal">
                      Connect your account via Google or GitHub from the top header to save progress securely and unlock multi-version cloud checkpointing history!
                    </p>
                  </div>
                )}

                {/* Versions Snapshot list */}
                {user && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Revision Milestones ({versions.length})
                    </span>

                    <div className="space-y-2">
                      {versions.map((ver) => (
                        <div key={ver.id} className="p-3 border border-slate-200 rounded-lg bg-white flex justify-between items-center hover:border-slate-400 transition">
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-xs bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-mono font-bold">
                                V{ver.versionNumber}
                              </span>
                              <strong className="text-xs text-slate-900 font-bold truncate max-w-[160px] block">
                                {ver.note}
                              </strong>
                            </div>
                            <span className="text-[9px] text-slate-400 font-mono block mt-1">
                              {ver.createdAt && typeof ver.createdAt.toDate === "function" 
                                ? ver.createdAt.toDate().toLocaleString() 
                                : ver.createdAt 
                                  ? String(ver.createdAt)
                                  : "Recently created"}
                            </span>
                          </div>
                          
                          <div className="flex items-center space-x-1.5 shrink-0">
                            <button
                              onClick={() => handleRestoreVersion(ver)}
                              className="text-[10px] bg-slate-950 hover:bg-slate-800 text-white font-bold px-2.5 py-1 rounded transition cursor-pointer"
                              title="Restore visual draft"
                            >
                              Restore
                            </button>
                            <button
                              onClick={() => handleDeleteVersionItem(ver.id)}
                              className="text-slate-300 hover:text-red-600 p-1 rounded transition"
                              title="Delete snapshot"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {versions.length === 0 && (
                        <div className="text-center py-8 text-xs text-slate-400 italic">
                          No back-ups created. Create your first snap above.
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </div>
            )}

          </div>

        </aside>

        {/* RIGHT PANEL: LIVE HIGH-FIDELITY PREVIEW CANVAS */}
        <main className={`flex-1 overflow-auto bg-slate-100 flex flex-col print:p-0 print:bg-white print:overflow-visible ${mobileView === "preview" ? "flex h-full" : "hidden lg:flex"}`}>
          
          {/* Canvas action header */}
          <div className="bg-slate-200/60 border-b border-slate-200 py-2 md:py-2.5 px-3 sm:px-6 flex justify-between items-center shrink-0 print:hidden text-xs">
            <span className="font-semibold text-slate-600 flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>Real-Time Interactive Print Preview Sheet</span>
            </span>

            <button
              onClick={triggerPrintPDF}
              className="bg-slate-900 border border-slate-950 dark:bg-slate-800 dark:border-slate-700 text-white px-2.5 py-1.5 sm:px-4 sm:py-1.5 rounded text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-700 transition flex items-center space-x-1.5 cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-brand-mint" />
              <span className="hidden xs:inline">Export PDF / Print</span>
              <span className="inline xs:hidden">Print</span>
            </button>
          </div>

          {/* Centered sheets wrapper */}
          <div ref={containerRef} className="flex-1 p-3 sm:p-[40px] flex items-start justify-center print:p-0 print:block print:h-auto overflow-y-auto overflow-x-hidden">
            
            {/* Live styled A4 Sheet document */}
            <div
              id="resume-a4-sheet"
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: "top center",
                transition: "transform 0.2s ease"
              }}
              className="w-[210mm] min-h-[297mm] bg-white p-[20mm] shadow-xl border border-slate-200 rounded-sm relative shrink-0 text-slate-800 print:shadow-none print:border-none print:w-full print:min-h-0 print:p-0 print:m-0 print:rounded-none"
            >
              
              {/* Dynamic layout engine according to selected Template configuration */}

              {/* TEMPLATE A: MODERN COLUMNAR */}
              {resume.templateId === "modern" && (
                <div className="flex flex-col space-y-6">
                  
                  {/* Modern Header block */}
                  <div
                    onClick={() => handleSectionSelect("personal")}
                    className="border-b pb-5 flex justify-between items-start group relative cursor-pointer hover:bg-slate-50/50 p-2 rounded transition"
                  >
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[9px] px-1.5 py-0.5 rounded">
                      Edit details
                    </div>
                    <div>
                      <h1 className="text-2xl font-black tracking-tight" style={{ color: resume.themeColor }}>
                        {resume.personalInfo.fullName || "Your Full Name"}
                      </h1>
                      <div className="text-sm font-semibold tracking-wide text-slate-700 mt-1 uppercase">
                        {resume.personalInfo.title || "Target Position Title"}
                      </div>
                    </div>

                    <div className="text-right text-[11px] text-slate-600 space-y-1 font-medium select-all">
                      {resume.personalInfo.email && <div className="flex items-center justify-end"><Mail className="w-3 h-3 mr-1 text-slate-400" /> {resume.personalInfo.email}</div>}
                      {resume.personalInfo.phone && <div className="flex items-center justify-end"><Phone className="w-3 h-3 mr-1 text-slate-400" /> {resume.personalInfo.phone}</div>}
                      {resume.personalInfo.website && <div className="flex items-center justify-end"><Globe className="w-3 h-3 mr-1 text-slate-400" /> {resume.personalInfo.website}</div>}
                      {resume.personalInfo.location && <div className="flex items-center justify-end"><MapPin className="w-3 h-3 mr-1 text-slate-400" /> {resume.personalInfo.location}</div>}
                    </div>
                  </div>

                  {/* Modern Split columns */}
                  <div className="grid grid-cols-12 gap-7">
                    
                    {/* Left Column (Left 4 columns mapping Contacts and Skills) */}
                    <div className="col-span-4 flex flex-col space-y-5">
                      {/* Left Sidebar Skills */}
                      {renderTemplateSection("skills")}
                      
                      {/* Left Sidebar Education if reordered/compact */}
                      {resume.layoutOrder.includes("education") && (
                        <div
                          id="left-col-education"
                          onClick={() => handleSectionSelect("education")}
                          className="group relative cursor-pointer hover:bg-slate-50/50 p-2 rounded transition"
                        >
                          <h3 className="text-xs uppercase tracking-wider font-bold mb-2 pb-0.5 border-b" style={{ color: resume.themeColor }}>
                            Academic History
                          </h3>
                          <div className="space-y-3 text-[11px]">
                            {resume.education.map(edu => (
                              <div key={edu.id}>
                                <strong className="text-slate-800 font-bold block">{edu.degree}</strong>
                                <span className="text-slate-600 block text-[10px]">{edu.school}</span>
                                <span className="text-slate-400 block text-[10px] font-mono">{edu.startDate} - {edu.endDate}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Column (Right 8 columns mapping Summary, Work, and Projects) */}
                    <div className="col-span-8 flex flex-col space-y-5">
                      {resume.layoutOrder.map((sec) => {
                        // Skip rendering skills & education in main stream if already routed
                        if (sec === "skills" || sec === "education" || sec === "personalInfo") return null;
                        return renderTemplateSection(sec);
                      })}
                    </div>

                  </div>

                </div>
              )}

              {/* TEMPLATE B: MINIMALIST CHIC */}
              {resume.templateId === "chic" && (
                <div className="flex flex-col space-y-6 font-serif">
                  
                  {/* Chic Centered Header block */}
                  <div
                    onClick={() => handleSectionSelect("personal")}
                    className="text-center border-b pb-5 group relative cursor-pointer hover:bg-slate-50/50 p-2.5 rounded transition"
                  >
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[9px] px-1.5 py-0.5 rounded font-sans">
                      Edit details
                    </div>
                    <h1 className="text-3xl font-normal tracking-wide text-slate-900 font-serif">
                      {resume.personalInfo.fullName || "Alexis Morgan"}
                    </h1>
                    <div className="text-xs tracking-widest text-slate-600 font-sans mt-1.5 uppercase font-medium">
                      {resume.personalInfo.title || "UX / Core Architect"}
                    </div>

                    <div className="mt-4 flex flex-wrap justify-center items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 font-sans">
                      {resume.personalInfo.email && <span className="flex items-center"><Mail className="w-3 h-3 mr-1" /> {resume.personalInfo.email}</span>}
                      {resume.personalInfo.phone && <span className="flex items-center"><Phone className="w-3 h-3 mr-1" /> {resume.personalInfo.phone}</span>}
                      {resume.personalInfo.website && <span className="flex items-center"><Globe className="w-3 h-3 mr-1" /> {resume.personalInfo.website}</span>}
                      {resume.personalInfo.location && <span className="flex items-center"><MapPin className="w-3 h-3 mr-1" /> {resume.personalInfo.location}</span>}
                    </div>
                  </div>

                  {/* Chic layout stream - Centered & elegant single-columns */}
                  <div className="space-y-6">
                    {resume.layoutOrder.map((sec) => {
                      if (sec === "personalInfo") return null;
                      return renderTemplateSection(sec);
                    })}
                  </div>

                </div>
              )}

              {/* TEMPLATE C: CREATIVE BOLD */}
              {resume.templateId === "creative" && (
                <div className="flex flex-col space-y-6">
                  
                  {/* Creative Header Band */}
                  <div
                    onClick={() => handleSectionSelect("personal")}
                    className="p-6 text-white rounded-lg flex justify-between items-center group relative cursor-pointer shadow-sm"
                    style={{ backgroundColor: resume.themeColor }}
                  >
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-white text-slate-900 text-[9px] px-1.5 py-0.5 rounded font-bold">
                      Edit details
                    </div>
                    <div>
                      <h1 className="text-2xl font-black tracking-wide">
                        {resume.personalInfo.fullName || "Alexis"}
                      </h1>
                      <div className="text-xs uppercase tracking-widest text-teal-200 mt-1 font-bold">
                        {resume.personalInfo.title}
                      </div>
                    </div>

                    <div className="text-right text-[11px] space-y-1 font-mono text-slate-100">
                      <div>{resume.personalInfo.email}</div>
                      <div>{resume.personalInfo.phone}</div>
                      <div>{resume.personalInfo.website}</div>
                      <div>{resume.personalInfo.location}</div>
                    </div>
                  </div>

                  {/* Block layout stream */}
                  <div className="space-y-5">
                    {resume.layoutOrder.map((sec) => {
                      if (sec === "personalInfo") return null;
                      return renderTemplateSection(sec);
                    })}
                  </div>

                </div>
              )}

              {/* TEMPLATE D: TECHNICAL COMPACT */}
              {resume.templateId === "technical" && (
                <div className="flex flex-col space-y-4 font-mono text-[11px]">
                  
                  {/* Technical minimal header */}
                  <div
                    onClick={() => handleSectionSelect("personal")}
                    className="border-b-2 border-slate-900 pb-3 flex justify-between items-baseline group relative cursor-pointer hover:bg-slate-50/50 p-1 rounded transition"
                  >
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 bg-slate-900 text-white text-[8px] px-1 py-0.5 rounded">
                      Edit / Details
                    </div>
                    <div>
                      <h1 className="text-xl font-bold tracking-tight text-slate-950">
                        {resume.personalInfo.fullName}
                      </h1>
                      <span className="text-xs font-semibold text-slate-700 block">
                        &gt; {resume.personalInfo.title}
                      </span>
                    </div>

                    <div className="text-right text-[10px] space-y-0.5 text-slate-600 font-mono select-all">
                      <div>{resume.personalInfo.email}</div>
                      <div>{resume.personalInfo.phone}</div>
                      <div>{resume.personalInfo.website}</div>
                      <div>{resume.personalInfo.location || "San Francisco-CA"}</div>
                    </div>
                  </div>

                  {/* Compact list */}
                  <div className="space-y-4">
                    {resume.layoutOrder.map((sec) => {
                      if (sec === "personalInfo") return null;
                      return renderTemplateSection(sec);
                    })}
                  </div>

                  <hr className="border-slate-300 mt-4 print:hidden" />
                  <p className="text-[9px] font-mono italic text-slate-400 text-center print:hidden">
                    &gt;_ Compiled & formatting ATS-optimized with system markers.
                  </p>

                </div>
              )}

            </div>

          </div>

        </main>

      </div>

      {/* Floating switcher for Mobile screens */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 lg:hidden print:hidden bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md text-white shadow-2xl rounded-full p-1.5 flex items-center border border-slate-700/50">
        <button
          onClick={() => setMobileView("edit")}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center space-x-1.5 ${mobileView === "edit" ? "bg-brand-blue text-white shadow-sm" : "text-slate-300 hover:text-white"}`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Edit Details</span>
        </button>
        <button
          onClick={() => {
            setMobileView("preview");
            // Auto trigger window resize or handle element bounds
            setTimeout(() => {
              window.dispatchEvent(new Event("resize"));
            }, 60);
          }}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center space-x-1.5 ${mobileView === "preview" ? "bg-brand-mint text-[#051c33] shadow-sm" : "text-slate-300 hover:text-white"}`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Preview CV</span>
        </button>
      </div>

    </div>
  );
}
