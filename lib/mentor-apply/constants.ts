import { getAllServices } from "@/lib/data/services-content";

export const APPLICATION_STEPS = [
  { number: 1, title: "Account" },
  { number: 2, title: "About you" },
  { number: 3, title: "Qualifications" },
  { number: 4, title: "Expertise" },
  { number: 5, title: "Experience" },
  { number: 6, title: "Availability" },
  { number: 7, title: "Scenarios" },
  { number: 8, title: "Conflicts & Referees" },
  { number: 9, title: "Declarations" },
];

export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "10minutemail.com",
  "yopmail.com",
  "trashmail.com",
  "sharklasers.com",
  "getnada.com",
  "dispostable.com",
  "fakeinbox.com",
  "throwawaymail.com",
  "mohmal.com",
  "maildrop.cc",
  "mintemail.com",
  "burnermail.io",
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] || "";
  if (!domain) return false;
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  for (const d of DISPOSABLE_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${d}`)) return true;
  }
  return false;
}

export function isLikelyAcademicEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] || "";
  return (
    domain.endsWith(".edu") ||
    domain.includes(".edu.") ||
    domain.includes(".ac.") ||
    domain.endsWith(".university")
  );
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export const SCENARIO_QUESTIONS = [
  {
    key: "rewrite_chapter",
    label: "(a) A student asks you to rewrite their chapter so it sounds better. What do you do?",
  },
  {
    key: "literature_summary",
    label: "(b) How would you give feedback on a literature review that only summarises papers?",
  },
  {
    key: "nonsignificant_results",
    label: "(c) A student's results are not significant and they ask you to make it work. What do you say?",
  },
  {
    key: "silent_student",
    label: "(d) A student goes silent for three weeks. How do you handle it?",
  },
] as const;

export const DISCIPLINE_OPTIONS = [
  "Social Sciences & Economics",
  "Health & Medical Sciences",
  "Business, Management & Finance",
  "Education & Pedagogy",
  "Engineering & Computing",
  "Arts, Humanities & Law",
  "Natural & Environmental Sciences",
];

export const METHOD_OPTIONS = ["Qualitative", "Quantitative", "Mixed Methods"];

export const SOFTWARE_OPTIONS = [
  "SPSS",
  "R",
  "Python",
  "Stata",
  "NVivo",
  "ATLAS.ti",
  "SmartPLS",
  "AMOS",
  "Excel",
  "LaTeX",
];

export const STUDY_LEVEL_OPTIONS = [
  "Undergraduate",
  "Master's",
  "PhD / Doctoral",
  "Postdoctoral / Faculty",
];

export const STUDENTS_MENTORED_RANGES = ["0-2", "3-10", "11-25", "26+"];
export const PUBLICATIONS_RANGES = ["0", "1-3", "4-10", "11+"];

export function getMentorServiceOptions(): string[] {
  return getAllServices().map((s) => s.title);
}

