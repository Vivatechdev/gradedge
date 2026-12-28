import { z } from "zod";
import { countWords, isDisposableEmail, SCENARIO_QUESTIONS } from "./constants";

const nonDisposableEmail = z
  .string()
  .trim()
  .email("Please enter a valid email address.")
  .refine((val) => !isDisposableEmail(val), {
    message: "Disposable email addresses are not permitted. Please use a personal or academic email.",
  });

const optionalNonDisposableEmail = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine((val) => !val || z.string().email().safeParse(val).success, {
    message: "Please enter a valid secondary email address.",
  })
  .refine((val) => !val || !isDisposableEmail(val), {
    message: "Disposable email addresses are not permitted.",
  });

export const QualificationSchema = z.object({
  degree: z.string().trim().min(2, "Degree title is required"),
  field: z.string().trim().min(2, "Field of study is required"),
  institution: z.string().trim().min(2, "Institution name is required"),
  institution_country: z.string().trim().optional().default(""),
  degree_year: z.number().int().min(1950).max(2030).nullable().optional(),
});

export const SoftwareSkillSchema = z.object({
  name: z.string().trim().min(1),
  level: z.enum(["Basic", "Intermediate", "Advanced"]),
});

export const RefereeSchema = z.object({
  name: z.string().trim().min(2, "Referee name is required"),
  role: z.string().trim().min(2, "Referee role/title is required"),
  institution: z.string().trim().min(2, "Referee institution is required"),
  relationship: z.string().trim().min(2, "Relationship is required"),
  contact: z.string().trim().max(150).optional().default(""),
});

export const DraftApplicationSchema = z.object({
  current_step: z.number().int().min(1).max(9).optional(),
  primary_email: nonDisposableEmail.optional(),
  secondary_email: optionalNonDisposableEmail,
  academic_email: optionalNonDisposableEmail,
  full_name: z.string().trim().max(140).optional(),
  display_first_name: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(40).optional(),
  country: z.string().trim().max(80).optional(),
  timezone: z.string().trim().max(80).optional(),
  languages: z.array(z.string().trim().min(1)).optional(),
  highest_degree: z.string().trim().max(120).optional(),
  field: z.string().trim().max(140).optional(),
  institution: z.string().trim().max(160).optional(),
  institution_country: z.string().trim().max(80).optional(),
  degree_year: z.number().int().min(1950).max(2030).nullable().optional(),
  current_role: z.string().trim().max(140).optional(),
  employer: z.string().trim().max(160).optional(),
  profile_links: z.array(z.string().trim()).optional(),
  qualifications: z.array(QualificationSchema).optional(),
  disciplines: z.array(z.string().trim()).optional(),
  sub_fields: z.string().trim().max(300).optional(),
  methods: z.array(z.string().trim()).optional(),
  software: z.array(SoftwareSkillSchema).optional(),
  study_levels: z.array(z.string().trim()).optional(),
  services_offered: z.array(z.string().trim()).optional(),
  supervision_years: z.number().int().min(0).max(60).nullable().optional(),
  students_mentored_range: z.string().trim().max(40).optional(),
  publications_range: z.string().trim().max(40).optional(),
  publication_links: z.array(z.string().trim()).optional(),
  editing_coaching_experience: z.string().trim().max(2500).optional(),
  weekly_hours: z.number().int().min(1).max(60).nullable().optional(),
  max_students: z.number().int().min(1).max(30).nullable().optional(),
  preferred_times: z.string().trim().max(300).optional(),
  start_date: z.string().trim().max(80).optional(),
  feedback_turnaround_commitment: z.boolean().optional(),
  conflict_institutions: z.string().trim().max(1000).optional(),
  answers: z.record(z.string(), z.string()).optional(),
  referees: z.array(RefereeSchema).optional(),
  declaration_truthful: z.boolean().optional(),
  declaration_id_consent: z.boolean().optional(),
  declaration_code_of_conduct: z.boolean().optional(),
  signature_name: z.string().trim().max(140).optional(),
});

export const SubmitApplicationSchema = z.object({
  primary_email: nonDisposableEmail,
  secondary_email: optionalNonDisposableEmail,
  academic_email: optionalNonDisposableEmail,
  full_name: z.string().trim().min(2, "Full name is required"),
  display_first_name: z.string().trim().min(2, "Display first name is required"),
  phone: z.string().trim().min(5, "Phone or WhatsApp number is required"),
  country: z.string().trim().min(2, "Country is required"),
  timezone: z.string().trim().default("UTC"),
  languages: z.array(z.string().trim().min(1)).min(1, "Please list at least one language"),
  highest_degree: z.string().trim().min(2, "Highest degree is required"),
  field: z.string().trim().min(2, "Field of study is required"),
  institution: z.string().trim().min(2, "Awarding institution is required"),
  institution_country: z.string().trim().min(2, "Institution country is required"),
  degree_year: z.number().int().min(1950).max(2030, "Enter a valid graduation year"),
  current_role: z.string().trim().min(2, "Current role is required"),
  employer: z.string().trim().min(2, "Current employer or affiliation is required"),
  profile_links: z
    .array(z.string().trim().url("Enter a valid URL (including https://)"))
    .min(1, "Please provide at least one ORCID, Google Scholar, or LinkedIn URL"),
  disciplines: z.array(z.string().trim().min(1)).min(1, "Select at least one discipline"),
  sub_fields: z.string().trim().min(2, "Enter your sub-fields"),
  methods: z.array(z.string().trim().min(1)).min(1, "Select at least one research method"),
  software: z.array(SoftwareSkillSchema).min(1, "Add at least one software tool and level"),
  study_levels: z.array(z.string().trim().min(1)).min(1, "Select at least one study level"),
  services_offered: z.array(z.string().trim().min(1)).min(1, "Select at least one service"),
  supervision_years: z.number().int().min(0).max(60),
  students_mentored_range: z.string().trim().min(1, "Select students mentored range"),
  publications_range: z.string().trim().min(1, "Select publications range"),
  publication_links: z
    .array(z.string().trim().url("Each publication link must be a valid URL"))
    .min(1, "Provide 1 to 3 publication or portfolio links")
    .max(3, "Maximum 3 publication links allowed"),
  editing_coaching_experience: z.string().trim().min(20, "Describe your editing or coaching experience"),
  weekly_hours: z.number().int().min(2, "Minimum 2 hours per week").max(60),
  max_students: z.number().int().min(1).max(30),
  preferred_times: z.string().trim().min(3, "Specify your preferred days and times"),
  start_date: z.string().trim().min(2, "Select a start date"),
  feedback_turnaround_commitment: z.literal(true, {
    message: "You must confirm the written feedback turnaround commitment.",
  }),
  conflict_institutions: z.string().trim().min(2, "List institutions where you teach or supervise (or enter None)"),
  answers: z.record(z.string(), z.string()).superRefine((ans, ctx) => {
    for (const q of SCENARIO_QUESTIONS) {
      const val = ans[q.key] || "";
      const wc = countWords(val);
      if (wc < 80 || wc > 250) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [q.key],
          message: `Answer must be between 80 and 250 words (currently ${wc} words).`,
        });
      }
    }
  }),
  referees: z.array(RefereeSchema).length(2, "Please provide details for two referees."),
  declaration_truthful: z.literal(true, { message: "Please confirm your application is truthful." }),
  declaration_id_consent: z.literal(true, { message: "Consent to identity verification and data processing is required." }),
  declaration_code_of_conduct: z.literal(true, { message: "You must agree to the GradEdge Mentor Code of Conduct." }),
  signature_name: z.string().trim().min(2, "Please type your full name as your signature."),
  captcha_token: z.string().trim().min(1, "Please complete the verification check."),
});

