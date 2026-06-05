import { ResumeData, TemplateDefinition } from "../types";

export const TEMPLATES: TemplateDefinition[] = [
  {
    id: "modern",
    name: "Modern Professional",
    description: "Sleek column layout with a clean left accent column. Ideal for corporate & tech roles.",
    thumbnail: "M"
  },
  {
    id: "chic",
    name: "Minimalist Chic",
    description: "Elegant serif typography, generous negative space, and sleek dividers. Perfect for creative & design fields.",
    thumbnail: "C"
  },
  {
    id: "creative",
    name: "Creative Bold",
    description: "Features a modern header band with solid accent blocks. Excellent for marking strong impressions.",
    thumbnail: "B"
  },
  {
    id: "technical",
    name: "Technical Compact",
    description: "High density layout utilizing clean monospaced items. Built specifically for developers and analysts.",
    thumbnail: "T"
  }
];

export const THEME_COLORS = [
  { name: "Royal Blue", value: "#2563eb" },
  { name: "Mint Fresh", value: "#10b981" },
  { name: "Mint Teal", value: "#2dd4bf" },
  { name: "Slate Navy", value: "#1e3a8a" },
  { name: "Electric Blue", value: "#3b82f6" },
  { name: "Emerald Moss", value: "#15803d" },
  { name: "Classic Charcoal", value: "#334155" }
];

export const DEFAULT_RESUME: ResumeData = {
  id: "default-resume",
  userId: "local-user",
  title: "Professional CV",
  templateId: "modern",
  themeColor: "#2563eb",
  layoutOrder: ["personalInfo", "summary", "experience", "education", "projects", "skills"],
  personalInfo: {
    fullName: "Alex Morgan",
    title: "Senior Frontend Engineer & Designer",
    email: "alex.morgan@email.com",
    phone: "+1 (555) 019-2834",
    website: "linkedin.com/in/alexmorgan",
    location: "San Francisco, CA",
    summary: "Passionate Frontend Architect with 7+ years of experience crafting high-performance, responsive web interfaces. Proven expert in React, TypeScript, and elegant micro-frontends with a keen eye for visual design systems and pixel-perfect transitions."
  },
  experience: [
    {
      id: "exp1",
      company: "InnovateTech Corp",
      role: "Lead UI Developer",
      startDate: "2023-01",
      endDate: "Present",
      current: true,
      description: "Led development of a high-traffic analytics dashboard, improving frame render times by 35% through virtualization and bundle splitting.\nMentored 4 junior engineers and standard product design workflows utilizing a custom styled React Tailwind component library.\nPartnered with product managers to implement A/B testing on core registration flows, resulting in a 14% conversion lift.",
      location: "San Francisco, CA"
    },
    {
      id: "exp2",
      company: "DigitalCraft Labs",
      role: "Senior React Engineer",
      startDate: "2019-06",
      endDate: "2022-12",
      current: false,
      description: "Designed and engineered an offline-first mobile WebApp using service workers, synchronization triggers, and Redux toolkit state.\nDeveloped custom micro-frontend extensions, enabling modular releases with independent deploy cycles.",
      location: "San Jose, CA"
    }
  ],
  education: [
    {
      id: "edu1",
      school: "University of California, Berkeley",
      degree: "B.S. Computer Science",
      fieldOfStudy: "Human-Computer Interaction",
      startDate: "2015-09",
      endDate: "2019-05",
      description: "Graduated with Honors. Specialized in interaction design and responsive algorithmic design structures.",
      location: "Berkeley, CA"
    }
  ],
  skills: [
    "TypeScript", "React / Next.js", "Tailwind CSS", "Node.js", "GraphQL", "UI/UX Design Systems", "Web Performance Tuning", "Responsive Design"
  ],
  projects: [
    {
      id: "proj1",
      name: "Prism UI Kit",
      description: "An open-source accessible, highly design-flexible React UI foundation library with native focus management and smooth animation overlays.",
      url: "github.com/prism-ui-kit",
      technologies: "React, custom CSS, Tailwind"
    }
  ]
};
