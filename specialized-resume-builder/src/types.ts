export interface PersonalInfo {
  fullName: string;
  email: string;
  phone: string;
  website: string;
  location: string;
  title: string;
  summary: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
  location: string;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  description: string;
  location: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  url: string;
  technologies: string;
}

export interface ResumeData {
  id: string;
  userId: string;
  title: string;
  templateId: string;
  themeColor: string;
  layoutOrder: string[];
  personalInfo: PersonalInfo;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: string[];
  projects: ProjectItem[];
  createdAt?: string | Date | any;
  updatedAt?: string | Date | any;
}

export interface ResumeVersion {
  id: string;
  resumeId: string;
  versionNumber: number;
  note: string;
  title: string;
  templateId: string;
  themeColor: string;
  layoutOrder: string[];
  personalInfo: PersonalInfo;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: string[];
  projects: ProjectItem[];
  createdAt: string | Date | any;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
}
