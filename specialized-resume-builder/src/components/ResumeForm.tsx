import React, { useState } from "react";
import { ResumeData, ExperienceItem, EducationItem, ProjectItem } from "../types";
import { 
  User, Briefcase, GraduationCap, FolderGit2, Code2, 
  ChevronUp, ChevronDown, Plus, Trash2, Sparkles, 
  Layout, Eye, EyeOff, RotateCcw, HelpCircle, CheckCircle
} from "lucide-react";

interface ResumeFormProps {
  data: ResumeData;
  onChange: (updated: ResumeData) => void;
  onUndo?: () => void;
  onClear?: () => void;
  onAIGenerateFull: (prompt: string) => Promise<void>;
  aiLoading: boolean;
}

export default function ResumeForm({ 
  data, 
  onChange, 
  onAIGenerateFull,
  aiLoading 
}: ResumeFormProps) {
  const [activeTab, setActiveTab] = useState<string>("personalInfo");
  const [aiPrompt, setAiPrompt] = useState<string>("");
  const [fieldActionLoading, setFieldActionLoading] = useState<{ [key: string]: boolean }>({});

  const updatePersonalInfo = (field: keyof typeof data.personalInfo, value: string) => {
    onChange({
      ...data,
      personalInfo: {
        ...data.personalInfo,
        [field]: value
      }
    });
  };

  // Optimize individual fields using server-side Gemini AI
  const polishField = async (path: string, originalText: string, updatedCallback: (polished: string) => void) => {
    if (!originalText.trim()) return;
    setFieldActionLoading(prev => ({ ...prev, [path]: true }));
    try {
      const response = await fetch("/api/gemini/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `Enhance, proofread, and professionally rewrite this resume text into high-impact, actionable language for professional resumes. Keep it same relative length and do not use lists/markdown bullets: "${originalText}"`,
          mode: "polish"
        })
      });
      const resData = await response.json();
      if (resData.result) {
        updatedCallback(resData.result.trim());
      } else if (resData.error) {
        alert(resData.error);
      }
    } catch (err) {
      console.error(err);
      alert("AI Service is temporarily unavailable.");
    } finally {
      setFieldActionLoading(prev => ({ ...prev, [path]: false }));
    }
  };

  // Experience Handlers
  const addExperience = () => {
    const newItem: ExperienceItem = {
      id: "exp-" + Math.random().toString(36).substring(2, 9),
      company: "",
      role: "",
      startDate: "",
      endDate: "",
      current: false,
      description: "",
      location: ""
    };
    onChange({
      ...data,
      experience: [...data.experience, newItem]
    });
  };

  const updateExperience = (id: string, field: keyof ExperienceItem, value: any) => {
    const updated = data.experience.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    });
    onChange({ ...data, experience: updated });
  };

  const removeExperience = (id: string) => {
    onChange({
      ...data,
      experience: data.experience.filter(item => item.id !== id)
    });
  };

  // Education Handlers
  const addEducation = () => {
    const newItem: EducationItem = {
      id: "edu-" + Math.random().toString(36).substring(2, 9),
      school: "",
      degree: "",
      fieldOfStudy: "",
      startDate: "",
      endDate: "",
      description: "",
      location: ""
    };
    onChange({
      ...data,
      education: [...data.education, newItem]
    });
  };

  const updateEducation = (id: string, field: keyof EducationItem, value: any) => {
    const updated = data.education.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    });
    onChange({ ...data, education: updated });
  };

  const removeEducation = (id: string) => {
    onChange({
      ...data,
      education: data.education.filter(item => item.id !== id)
    });
  };

  // Project Handlers
  const addProject = () => {
    const newItem: ProjectItem = {
      id: "proj-" + Math.random().toString(36).substring(2, 9),
      name: "",
      description: "",
      url: "",
      technologies: ""
    };
    onChange({
      ...data,
      projects: [...data.projects, newItem]
    });
  };

  const updateProject = (id: string, field: keyof ProjectItem, value: any) => {
    const updated = data.projects.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    });
    onChange({ ...data, projects: updated });
  };

  const removeProject = (id: string) => {
    onChange({
      ...data,
      projects: data.projects.filter(item => item.id !== id)
    });
  };

  // Skill Handlers
  const [skillInput, setSkillInput] = useState<string>("");
  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillInput.trim()) return;
    if (!data.skills.includes(skillInput.trim())) {
      onChange({
        ...data,
        skills: [...data.skills, skillInput.trim()]
      });
    }
    setSkillInput("");
  };

  const removeSkill = (skill: string) => {
    onChange({
      ...data,
      skills: data.skills.filter(s => s !== skill)
    });
  };

  // Layout drag or arrow re-ordering
  const moveSection = (index: number, direction: "up" | "down") => {
    const newOrder = [...data.layoutOrder];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newOrder.length) return;
    
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;

    onChange({
      ...data,
      layoutOrder: newOrder
    });
  };

  // Readable names mapping
  const sectionNameMap: { [key: string]: string } = {
    personalInfo: "Contact Header",
    summary: "Professional Summary",
    experience: "Work Experience",
    education: "Academic History",
    projects: "Featured Projects",
    skills: "Core Expertise"
  };

  return (
    <div id="editor-container" className="flex flex-col bg-white rounded-xl border border-gray-100 shadow-sm h-full overflow-hidden">
      
      {/* AI Assistant Banner */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 border-b border-blue-100">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-blue-600 rounded-lg text-white">
            <Sparkles id="ai-banner-icon" className="w-4 h-4 animate-pulse" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
              AI One-Click Auto-Generative Assistant
            </h3>
            <p className="text-xs text-gray-600 mt-1">
              Provide a rough outline of your target role and brief credentials. Let Gemini generate a fully personalized resume!
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                placeholder="e.g., Software Engineer with 2 yrs React & Node experience..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="flex-1 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!aiPrompt.trim()) return;
                  onAIGenerateFull(aiPrompt);
                }}
                disabled={aiLoading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-medium rounded-lg px-4 py-1.5 text-xs transition-colors flex items-center gap-1 shrink-0"
              >
                {aiLoading ? (
                  <span className="inline-block animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent" />
                ) : "Create Resume ✨"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Editing Section Header Tab Navigation */}
      <div className="flex border-b border-gray-100 overflow-x-auto scrollbar-none shrink-0">
        <button
          onClick={() => setActiveTab("personalInfo")}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all shrink-0 ${activeTab === "personalInfo" ? "border-blue-600 text-blue-600 bg-blue-50/20" : "border-transparent text-gray-500 hover:text-gray-800"}`}
        >
          <User className="w-3.5 h-3.5" />
          Contact Info
        </button>
        <button
          onClick={() => setActiveTab("experience")}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all shrink-0 ${activeTab === "experience" ? "border-blue-600 text-blue-600 bg-blue-50/20" : "border-transparent text-gray-500 hover:text-gray-800"}`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          Experience ({data.experience.length})
        </button>
        <button
          onClick={() => setActiveTab("education")}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all shrink-0 ${activeTab === "education" ? "border-blue-600 text-blue-600 bg-blue-50/20" : "border-transparent text-gray-500 hover:text-gray-800"}`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Education ({data.education.length})
        </button>
        <button
          onClick={() => setActiveTab("projects")}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all shrink-0 ${activeTab === "projects" ? "border-blue-600 text-blue-600 bg-blue-50/20" : "border-transparent text-gray-500 hover:text-gray-800"}`}
        >
          <FolderGit2 className="w-3.5 h-3.5" />
          Projects ({data.projects.length})
        </button>
        <button
          onClick={() => setActiveTab("skills")}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all shrink-0 ${activeTab === "skills" ? "border-blue-600 text-blue-600 bg-blue-50/20" : "border-transparent text-gray-500 hover:text-gray-800"}`}
        >
          <Code2 className="w-3.5 h-3.5" />
          Skills
        </button>
        <button
          onClick={() => setActiveTab("layout")}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all shrink-0 ${activeTab === "layout" ? "border-blue-600 text-blue-600 bg-blue-50/20" : "border-transparent text-gray-500 hover:text-gray-800"}`}
        >
          <Layout className="w-3.5 h-3.5" />
          Section Layout
        </button>
      </div>

      {/* Editor Main Controls Body scrollable */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">

        {/* 1. PERSONAL INFO TAB */}
        {activeTab === "personalInfo" && (
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Contact Header Details</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={data.personalInfo.fullName}
                  onChange={(e) => updatePersonalInfo("fullName", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. Alex Morgan"
                />
              </div>
              
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Target Professional Title</label>
                <input
                  type="text"
                  value={data.personalInfo.title}
                  onChange={(e) => updatePersonalInfo("title", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. Senior Frontend Architect"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={data.personalInfo.email}
                  onChange={(e) => updatePersonalInfo("email", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. alex@example.com"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={data.personalInfo.phone}
                  onChange={(e) => updatePersonalInfo("phone", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. +1 (555) 123-4567"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Website or Portfolio Link</label>
                <input
                  type="text"
                  value={data.personalInfo.website}
                  onChange={(e) => updatePersonalInfo("website", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. github.com/alexm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Office Location</label>
                <input
                  type="text"
                  value={data.personalInfo.location}
                  onChange={(e) => updatePersonalInfo("location", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. San Francisco, CA"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-medium text-gray-700">Executive Summary</label>
                <button
                  type="button"
                  onClick={() => polishField("personalInfo.summary", data.personalInfo.summary, (polished) => updatePersonalInfo("summary", polished))}
                  disabled={fieldActionLoading["personalInfo.summary"] || !data.personalInfo.summary}
                  className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  {fieldActionLoading["personalInfo.summary"] ? "Polishing..." : "AI Improve Summary ✨"}
                </button>
              </div>
              <textarea
                value={data.personalInfo.summary}
                onChange={(e) => updatePersonalInfo("summary", e.target.value)}
                rows={4}
                className="w-full border border-gray-200 rounded-lg p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                placeholder="Write a brief overview of your skills, passion, and accomplishments."
              />
            </div>
          </div>
        )}

        {/* 2. EXPERIENCE TAB */}
        {activeTab === "experience" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Professional Background</h4>
              <button
                type="button"
                onClick={addExperience}
                className="bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Experience
              </button>
            </div>

            {data.experience.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-xs">
                No work log experiences added yet. Click &quot;Add Experience&quot; to begin!
              </div>
            ) : (
              <div className="space-y-4">
                {data.experience.map((item, idx) => (
                  <div key={item.id} className="p-4 border border-gray-100 rounded-xl bg-gray-50/50 space-y-3 relative group">
                    <button
                      type="button"
                      onClick={() => removeExperience(item.id)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-red-500 transition-colors p-1"
                      title="Delete experience"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-blue-600 inline-block bg-blue-50 px-2 py-0.5 rounded"># {idx + 1}</span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Company Name</label>
                        <input
                          type="text"
                          value={item.company}
                          onChange={(e) => updateExperience(item.id, "company", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Job Role / Designation</label>
                        <input
                          type="text"
                          value={item.role}
                          onChange={(e) => updateExperience(item.id, "role", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Location</label>
                        <input
                          type="text"
                          value={item.location}
                          onChange={(e) => updateExperience(item.id, "location", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                          placeholder="e.g. New York, NY"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Start Date</label>
                          <input
                            type="month"
                            value={item.startDate}
                            onChange={(e) => updateExperience(item.id, "startDate", e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-gray-600 mb-0.5">End Date</label>
                          <input
                            type="month"
                            value={item.endDate}
                            disabled={item.current}
                            onChange={(e) => updateExperience(item.id, "endDate", e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-400"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 mt-2">
                      <input
                        type="checkbox"
                        id={`curr-${item.id}`}
                        checked={item.current}
                        onChange={(e) => {
                          const val = e.target.checked;
                          updateExperience(item.id, "current", val);
                          if (val) updateExperience(item.id, "endDate", "Present");
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                      />
                      <label htmlFor={`curr-${item.id}`} className="text-xs font-medium text-gray-600">Currently work here</label>
                    </div>

                    <div className="mt-2">
                      <div className="flex justify-between items-center mb-0.5">
                        <label className="block text-[11px] font-medium text-gray-600">Accomplishments & Job Duties (Separate by newlines for bullet points)</label>
                        <button
                          type="button"
                          onClick={() => polishField(`exp.${item.id}`, item.description, (polished) => updateExperience(item.id, "description", polished))}
                          disabled={fieldActionLoading[`exp.${item.id}`] || !item.description}
                          className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 disabled:opacity-50"
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          {fieldActionLoading[`exp.${item.id}`] ? "Polishing..." : "AI Professional Revise ✨"}
                        </button>
                      </div>
                      <textarea
                        value={item.description}
                        onChange={(e) => updateExperience(item.id, "description", e.target.value)}
                        rows={3}
                        placeholder="Mentored engineers. Streamlined architecture. Reduced latency."
                        className="w-full bg-white border border-gray-200 rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. EDUCATION TAB */}
        {activeTab === "education" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Academic Background</h4>
              <button
                type="button"
                onClick={addEducation}
                className="bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Education
              </button>
            </div>

            {data.education.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-xs">
                No educational courses of study listed. Click &quot;Add Education&quot; to begin!
              </div>
            ) : (
              <div className="space-y-4">
                {data.education.map((item, idx) => (
                  <div key={item.id} className="p-4 border border-gray-100 rounded-xl bg-gray-50/50 space-y-3 relative">
                    <button
                      type="button"
                      onClick={() => removeEducation(item.id)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-red-500 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-teal-600 inline-block bg-teal-50 px-2 py-0.5 rounded"># {idx + 1}</span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">School / College / University</label>
                        <input
                          type="text"
                          value={item.school}
                          onChange={(e) => updateEducation(item.id, "school", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Degree Earned (e.g., B.Sc, M.S.)</label>
                        <input
                          type="text"
                          value={item.degree}
                          onChange={(e) => updateEducation(item.id, "degree", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Field of Study / Major</label>
                        <input
                          type="text"
                          value={item.fieldOfStudy}
                          onChange={(e) => updateEducation(item.id, "fieldOfStudy", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Location</label>
                          <input
                            type="text"
                            value={item.location}
                            onChange={(e) => updateEducation(item.id, "location", e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                            placeholder="e.g. Austin, TX"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-gray-600 mb-0.5">End Year</label>
                          <input
                            type="text"
                            value={item.endDate}
                            onChange={(e) => updateEducation(item.id, "endDate", e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                            placeholder="e.g. 2022"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-2">
                      <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Highlights, Projects, or Minor Details (Optional)</label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateEducation(item.id, "description", e.target.value)}
                        className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        placeholder="e.g. Magna Cum Laude. GPA: 3.9."
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. PROJECTS TAB */}
        {activeTab === "projects" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Notable Projects</h4>
              <button
                type="button"
                onClick={addProject}
                className="bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>

            {data.projects.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-xs">
                No custom projects listed yet. Click &quot;Add Project&quot; to begin!
              </div>
            ) : (
              <div className="space-y-4">
                {data.projects.map((item, idx) => (
                  <div key={item.id} className="p-4 border border-gray-100 rounded-xl bg-gray-50/50 space-y-3 relative">
                    <button
                      type="button"
                      onClick={() => removeProject(item.id)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-red-500 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-purple-600 inline-block bg-purple-50 px-2 py-0.5 rounded"># {idx + 1}</span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Project Name</label>
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateProject(item.id, "name", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Demo or Source Link (e.g., GitHub, live URL)</label>
                        <input
                          type="text"
                          value={item.url}
                          onChange={(e) => updateProject(item.id, "url", e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                          placeholder="e.g. github.com/user/project"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Technologies Used (Separated by commas)</label>
                      <input
                        type="text"
                        value={item.technologies}
                        onChange={(e) => updateProject(item.id, "technologies", e.target.value)}
                        className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        placeholder="e.g. React, Docker, WebRTC"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-0.5">
                        <label className="block text-[11px] font-medium text-gray-600">Project Description</label>
                        <button
                          type="button"
                          onClick={() => polishField(`proj.${item.id}`, item.description, (polished) => updateProject(item.id, "description", polished))}
                          disabled={fieldActionLoading[`proj.${item.id}`] || !item.description}
                          className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 disabled:opacity-50"
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          {fieldActionLoading[`proj.${item.id}`] ? "Polishing..." : "AI Improve Project description ✨"}
                        </button>
                      </div>
                      <textarea
                        value={item.description}
                        onChange={(e) => updateProject(item.id, "description", e.target.value)}
                        rows={2}
                        className="w-full bg-white border border-gray-200 rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        placeholder="Created a WebGL visualization tool that..."
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. SKILLS TAB */}
        {activeTab === "skills" && (
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Skills & Core Expertise</h4>
            
            <form onSubmit={handleAddSkill} className="flex gap-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                placeholder="e.g. Kubernetes, React Native, Figma..."
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg px-4 text-xs shrink-0 transition-colors"
              >
                Add Skill
              </button>
            </form>

            <p className="text-xs text-gray-500">
              Click individual tags to remove skills or adjust keywords to match candidate job titles.
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
              {data.skills.map((skill) => (
                <button
                  type="button"
                  key={skill}
                  onClick={() => removeSkill(skill)}
                  className="bg-gray-100 hover:bg-red-50 hover:text-red-600 text-gray-800 text-xs px-3 py-1.5 rounded-lg border border-gray-200/50 flex items-center gap-1.5 transition-colors"
                  title="Click to remove"
                >
                  <span>{skill}</span>
                  <span className="text-gray-400 group-hover:text-red-500 text-[10px]">✕</span>
                </button>
              ))}
              {data.skills.length === 0 && (
                <div className="text-center py-6 text-gray-400 text-xs w-full">
                  No skills tags configured. Press Enter or click &quot;Add Skill&quot; above to append tags.
                </div>
              )}
            </div>
          </div>
        )}

        {/* 6. LAYOUT TAB (ARROW REORDERING) */}
        {activeTab === "layout" && (
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Customize Section Ordering</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Tailor the flow of your resume below. Use the arrow buttons to position sections up or down, or customize which core info gets presented first.
            </p>

            <div className="space-y-2 pt-2">
              {data.layoutOrder.map((sectionId, idx) => (
                <div 
                  key={sectionId}
                  className="flex items-center justify-between p-3.5 bg-gray-50 border border-gray-200/60 rounded-xl hover:border-blue-200 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-bold text-gray-400 inline-block w-4">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-semibold text-gray-800">
                      {sectionNameMap[sectionId] || sectionId}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveSection(idx, "up")}
                      disabled={idx === 0 || sectionId === "personalInfo"}
                      className="p-1 px-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, "down")}
                      disabled={idx === data.layoutOrder.length - 1 || sectionId === "personalInfo"}
                      className="p-1 px-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
