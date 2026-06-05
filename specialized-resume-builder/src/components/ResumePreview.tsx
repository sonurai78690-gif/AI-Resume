import { ResumeData, ExperienceItem, EducationItem, ProjectItem } from "../types";
import { Mail, Phone, Globe, MapPin, ExternalLink, Calendar } from "lucide-react";

interface ResumePreviewProps {
  data: ResumeData;
}

export default function ResumePreview({ data }: ResumePreviewProps) {
  const { personalInfo, experience, education, projects, skills, themeColor, templateId, layoutOrder } = data;

  // Render individual sections dynamically to map layout orders
  const renderSection = (sectionId: string) => {
    switch (sectionId) {
      case "summary":
        if (!personalInfo.summary) return null;
        return (
          <div key="summary" className="mb-6 page-break-avoid">
            <h3 
              className="text-xs uppercase tracking-wider font-bold mb-2 pb-0.5 border-b"
              style={{ borderColor: themeColor, color: themeColor }}
            >
              Professional Profile
            </h3>
            <p className="text-xs text-gray-700 leading-relaxed text-left">{personalInfo.summary}</p>
          </div>
        );

      case "experience":
        if (experience.length === 0) return null;
        return (
          <div key="experience" className="mb-6 page-break-avoid">
            <h3 
              className="text-xs uppercase tracking-wider font-bold mb-2 pb-0.5 border-b"
              style={{ borderColor: themeColor, color: themeColor }}
            >
              Professional Experience
            </h3>
            <div className="space-y-4">
              {experience.map((exp) => (
                <div key={exp.id} className="text-left">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-xs font-bold text-gray-900">{exp.role}</h4>
                      <div className="text-xs text-gray-600 font-medium">{exp.company}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-mono font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                        {exp.startDate} — {exp.current ? "Present" : exp.endDate}
                      </span>
                      {exp.location && (
                        <div className="text-[10px] text-gray-400 mt-1 flex items-center justify-end gap-0.5">
                          <MapPin className="w-2.5 h-2.5" />
                          {exp.location}
                        </div>
                      )}
                    </div>
                  </div>
                  {exp.description && (
                    <ul className="list-disc pl-4 mt-2 space-y-1 text-gray-700">
                      {exp.description.split("\n").map((bullet, idx) => (
                        <li key={idx} className="text-xs leading-relaxed">{bullet}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        );

      case "education":
        if (education.length === 0) return null;
        return (
          <div key="education" className="mb-6 page-break-avoid">
            <h3 
              className="text-xs uppercase tracking-wider font-bold mb-2 pb-0.5 border-b"
              style={{ borderColor: themeColor, color: themeColor }}
            >
              Education History
            </h3>
            <div className="space-y-3">
              {education.map((edu) => (
                <div key={edu.id} className="flex justify-between items-start text-left">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">
                      {edu.degree} {edu.fieldOfStudy ? `in ${edu.fieldOfStudy}` : ""}
                    </h4>
                    <div className="text-xs text-gray-600 font-medium">{edu.school}</div>
                    {edu.description && (
                      <p className="text-[10px] text-gray-500 mt-1 italic">{edu.description}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] font-mono font-medium text-gray-500">
                      Completed: {edu.endDate}
                    </span>
                    {edu.location && (
                      <div className="text-[10px] text-gray-400 mt-0.5">{edu.location}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case "projects":
        if (projects.length === 0) return null;
        return (
          <div key="projects" className="mb-6 page-break-avoid">
            <h3 
              className="text-xs uppercase tracking-wider font-bold mb-2 pb-0.5 border-b"
              style={{ borderColor: themeColor, color: themeColor }}
            >
              Featured Projects
            </h3>
            <div className="space-y-3">
              {projects.map((proj) => (
                <div key={proj.id} className="text-left">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-gray-900 flex items-center gap-1">
                      {proj.name}
                      {proj.url && (
                        <a 
                          href={proj.url.startsWith("http") ? proj.url : `https://${proj.url}`}
                          target="_blank" 
                          rel="noreferrer" 
                          referrerPolicy="no-referrer"
                          className="text-gray-400 hover:text-blue-600 transition-colors"
                        >
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </h4>
                    {proj.technologies && (
                      <span className="text-[9px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                        {proj.technologies}
                      </span>
                    )}
                  </div>
                  {proj.description && (
                    <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">{proj.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        );

      case "skills":
        if (skills.length === 0) return null;
        return (
          <div key="skills" className="mb-6 page-break-avoid">
            <h3 
              className="text-xs uppercase tracking-wider font-bold mb-2 pb-0.5 border-b"
              style={{ borderColor: themeColor, color: themeColor }}
            >
              Core Expertise
            </h3>
            <div className="flex flex-wrap gap-1.5 pt-0.5 justify-start">
              {skills.map((skill) => (
                <span 
                  key={skill} 
                  className="text-xs border text-gray-700 px-2.5 py-1 rounded bg-gray-50/50"
                  style={{ borderLeftColor: themeColor, borderLeftWidth: "3px" }}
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

  // Switch structure based on templateId settings
  return (
    <div className="w-full h-full bg-gray-500 rounded-xl p-4 md:p-6 shadow-inner flex justify-center items-start overflow-y-auto min-h-[600px] select-all">
      <div 
        id="resume-print-area" 
        className="w-full bg-white text-gray-800 shadow-md rounded border border-gray-100 p-8 md:p-10 text-xs flex flex-col justify-between transition-all"
        style={{ 
          maxWidth: "794px", // Standard A4 ratio
          minHeight: "1000px",
          fontFamily: templateId === "chic" ? '"Georgia", serif' : '"Inter", sans-serif'
        }}
      >
        
        {/* TEMPLATE DECORATION OR CONDITIONAL HEADERS */}
        
        {/* TEMPLATE A: MODERN DUO SIDEBAR */}
        {templateId === "modern" && (
          <div className="flex flex-col md:flex-row gap-8 text-left h-full flex-1">
            
            {/* Sidebar Column (Left or Right) */}
            <div className="w-full md:w-1/3 border-r pr-6 md:border-gray-100 flex flex-col bg-gray-50/40 p-4 -m-4 rounded-l">
              <div className="mb-6">
                <h1 className="text-lg font-extrabold text-gray-900 tracking-tight">{personalInfo.fullName || "Unspecified Name"}</h1>
                <p className="text-xs font-semibold mt-1" style={{ color: themeColor }}>{personalInfo.title || "Target Discipline"}</p>
              </div>

              <div className="space-y-3 mb-6">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Contact</h4>
                {personalInfo.email && (
                  <div className="flex items-center gap-2 text-[11px] text-gray-600">
                    <Mail className="w-3 h-3 text-gray-400 shrink-0" />
                    <span className="truncate">{personalInfo.email}</span>
                  </div>
                )}
                {personalInfo.phone && (
                  <div className="flex items-center gap-2 text-[11px] text-gray-600">
                    <Phone className="w-3 h-3 text-gray-400 shrink-0" />
                    <span>{personalInfo.phone}</span>
                  </div>
                )}
                {personalInfo.website && (
                  <div className="flex items-center gap-2 text-[11px] text-gray-600">
                    <Globe className="w-3 h-3 text-gray-400 shrink-0" />
                    <span className="truncate">{personalInfo.website}</span>
                  </div>
                )}
                {personalInfo.location && (
                  <div className="flex items-center gap-2 text-[11px] text-gray-600">
                    <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                    <span>{personalInfo.location}</span>
                  </div>
                )}
              </div>

              {/* In Modern view, custom order only dictates sub-body layout, keeping skills / education sidebar-fixed or aligned */}
              <div className="space-y-6">
                {/* Fixed skills inside sidebar */}
                {skills.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-2">Technical Skills</h4>
                    <div className="flex flex-col gap-1.5">
                      {skills.map((skill) => (
                        <div key={skill} className="flex items-center justify-between text-[11px] text-gray-700">
                          <span>{skill}</span>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: themeColor }} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fixed education inside sidebar */}
                {education.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-2">Education</h4>
                    <div className="space-y-2.5">
                      {education.map((edu) => (
                        <div key={edu.id} className="text-left">
                          <div className="font-bold text-gray-800 text-[11px]">{edu.degree}</div>
                          <div className="text-gray-600 text-[10px]">{edu.school}</div>
                          <div className="text-gray-400 text-[9px]">{edu.endDate}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Main Content Column */}
            <div className="flex-1 space-y-6">
              {layoutOrder
                .filter(id => id !== "skills" && id !== "education")
                .map(id => renderSection(id))}
            </div>
          </div>
        )}

        {/* TEMPLATE B: MINIMALIST CHIC */}
        {templateId === "chic" && (
          <div className="h-full flex-1 flex flex-col justify-start">
            {/* Centered Elegant Header */}
            <div className="text-center mb-8">
              <h1 className="text-2xl font-serif text-gray-900 tracking-wide font-normal mb-1">{personalInfo.fullName || "Unspecified Name"}</h1>
              <p className="text-xs uppercase tracking-widest font-sans italic text-gray-500 mb-4">{personalInfo.title || "Target Discipline"}</p>
              
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-gray-600 text-[10px] font-sans">
                {personalInfo.email && <span className="flex items-center gap-1"><Mail className="w-2.5 h-2.5" />{personalInfo.email}</span>}
                {personalInfo.phone && <span className="flex items-center gap-1"><Phone className="w-2.5 h-2.5" />{personalInfo.phone}</span>}
                {personalInfo.website && <span className="flex items-center gap-1"><Globe className="w-2.5 h-2.5" />{personalInfo.website}</span>}
                {personalInfo.location && <span className="flex items-center gap-1"><MapPin className="w-2.5 h-2.5" />{personalInfo.location}</span>}
              </div>
            </div>

            {/* Sub-body rendering custom layout flow elements */}
            <div className="space-y-6">
              {layoutOrder.map(id => renderSection(id))}
            </div>
          </div>
        )}

        {/* TEMPLATE C: CREATIVE BOLD HEADER */}
        {templateId === "creative" && (
          <div className="h-full flex-1 flex flex-col justify-start">
            {/* Colored Header Block */}
            <div 
              className="p-6 rounded-lg text-white mb-6 text-left flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-sm"
              style={{ backgroundColor: themeColor }}
            >
              <div>
                <h1 className="text-xl font-black tracking-tight">{personalInfo.fullName || "Unspecified Name"}</h1>
                <p className="text-xs text-white/90 font-semibold uppercase tracking-wider mt-0.5">{personalInfo.title || "Target Discipline"}</p>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-white/95 shrink-0 font-medium">
                {personalInfo.email && <div className="truncate flex items-center gap-1"><Mail className="w-3 h-3 text-white/70" />{personalInfo.email}</div>}
                {personalInfo.phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-white/70" />{personalInfo.phone}</div>}
                {personalInfo.website && <div className="truncate flex items-center gap-1"><Globe className="w-3 h-3 text-white/70" />{personalInfo.website}</div>}
                {personalInfo.location && <div className="flex items-center gap-1"><MapPin className="w-3 h-3 text-white/70" />{personalInfo.location}</div>}
              </div>
            </div>

            {/* Custom Layout Ordered sections */}
            <div className="space-y-6">
              {layoutOrder.map(id => renderSection(id))}
            </div>
          </div>
        )}

        {/* TEMPLATE D: TECHNICAL COMPACT MONO */}
        {templateId === "technical" && (
          <div className="h-full flex-1 flex flex-col justify-start font-mono text-[11px]">
            {/* Header Structure */}
            <div className="border-b-2 pb-4 mb-5 text-left flex justify-between items-end">
              <div>
                <h1 className="text-lg font-bold tracking-tight text-gray-900 font-sans uppercase">{personalInfo.fullName || "UNSPECIFIED"}</h1>
                <p className="text-xs font-semibold text-gray-700 mt-0.5" style={{ color: themeColor }}>{personalInfo.title || "DEV-OPS / SYSTEM ARCHITECT"}</p>
              </div>
              <div className="text-right shrink-0 text-[10px] space-y-0.5 text-gray-600 font-sans">
                {personalInfo.email && <div>{personalInfo.email}</div>}
                {personalInfo.phone && <div>{personalInfo.phone}</div>}
                {personalInfo.website && <div>{personalInfo.website}</div>}
                {personalInfo.location && <div>{personalInfo.location}</div>}
              </div>
            </div>

            {/* Custom Layout Flow sections */}
            <div className="space-y-6">
              {layoutOrder.map(id => renderSection(id))}
            </div>
          </div>
        )}

        {/* Humble Footer credits branding check */}
        <div className="border-t pt-2 text-[9px] text-gray-400 font-sans text-center mt-10 print:hidden flex justify-between items-center">
          <span>Formatted securely via Specialized Resume Builder</span>
          <span>Click &quot;Command + P&quot; or download to print</span>
        </div>
      </div>
    </div>
  );
}
