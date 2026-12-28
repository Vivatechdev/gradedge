"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  APPLICATION_STEPS,
  SCENARIO_QUESTIONS,
  DISCIPLINE_OPTIONS,
  METHOD_OPTIONS,
  SOFTWARE_OPTIONS,
  STUDY_LEVEL_OPTIONS,
  STUDENTS_MENTORED_RANGES,
  PUBLICATIONS_RANGES,
  countWords,
  isDisposableEmail,
  isLikelyAcademicEmail,
  getMentorServiceOptions,
} from "@/lib/mentor-apply/constants";
import { Checklist } from "@/components/ui/checklist";

interface ExtraQualification {
  degree: string;
  field: string;
  institution: string;
  institution_country: string;
  degree_year: number | null;
}

interface SoftwareSkill {
  name: string;
  level: "Basic" | "Intermediate" | "Advanced";
}

interface RefereeItem {
  name: string;
  role: string;
  institution: string;
  relationship: string;
  contact: string;
}

interface UploadedDoc {
  id: string;
  type: "degree_certificate" | "cv";
  file_name: string;
  status: string;
}

export function MentorApplyWizard({
  userEmail,
  captchaSiteKey,
}: {
  userEmail: string;
  captchaSiteKey: string;
}) {
  const serviceOptions = getMentorServiceOptions();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveLabel, setSaveLabel] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [appStatus, setAppStatus] = useState<string>("draft");
  const [reapplyBlockedMsg, setReapplyBlockedMsg] = useState<string | null>(null);

  // Step 1
  const [primaryEmail, setPrimaryEmail] = useState(userEmail);
  const [secondaryEmail, setSecondaryEmail] = useState("");
  const [academicEmail, setAcademicEmail] = useState("");
  const [academicVerified, setAcademicVerified] = useState(false);
  const [academicVerifyMsg, setAcademicVerifyMsg] = useState<string | null>(null);
  const [sendingAcadVerify, setSendingAcadVerify] = useState(false);

  // Step 2
  const [fullName, setFullName] = useState("");
  const [displayFirstName, setDisplayFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [languagesText, setLanguagesText] = useState("English");

  // Step 3
  const [highestDegree, setHighestDegree] = useState("");
  const [field, setField] = useState("");
  const [institution, setInstitution] = useState("");
  const [institutionCountry, setInstitutionCountry] = useState("");
  const [degreeYear, setDegreeYear] = useState<string>("");
  const [currentRole, setCurrentRole] = useState("");
  const [employer, setEmployer] = useState("");
  const [profileLinks, setProfileLinks] = useState<string[]>([""]);
  const [qualifications, setQualifications] = useState<ExtraQualification[]>([]);
  const [degreeDoc, setDegreeDoc] = useState<UploadedDoc | null>(null);
  const [uploadingDegree, setUploadingDegree] = useState(false);

  // Step 4
  const [disciplines, setDisciplines] = useState<string[]>([]);
  const [subFields, setSubFields] = useState("");
  const [methods, setMethods] = useState<string[]>([]);
  const [software, setSoftware] = useState<SoftwareSkill[]>([]);
  const [studyLevels, setStudyLevels] = useState<string[]>([]);
  const [servicesOffered, setServicesOffered] = useState<string[]>([]);

  // Step 5
  const [supervisionYears, setSupervisionYears] = useState<string>("0");
  const [studentsMentoredRange, setStudentsMentoredRange] = useState("3-10");
  const [publicationsRange, setPublicationsRange] = useState("1-3");
  const [publicationLinks, setPublicationLinks] = useState<string[]>([""]);
  const [editingExperience, setEditingExperience] = useState("");
  const [cvDoc, setCvDoc] = useState<UploadedDoc | null>(null);
  const [uploadingCv, setUploadingCv] = useState(false);

  // Step 6
  const [weeklyHours, setWeeklyHours] = useState<string>("6");
  const [maxStudents, setMaxStudents] = useState<string>("3");
  const [preferredTimes, setPreferredTimes] = useState("");
  const [startDate, setStartDate] = useState("");
  const [turnaroundCommit, setTurnaroundCommit] = useState(false);

  // Step 7
  const [answers, setAnswers] = useState<Record<string, string>>({
    rewrite_chapter: "",
    literature_summary: "",
    nonsignificant_results: "",
    silent_student: "",
  });

  // Step 8
  const [conflictInstitutions, setConflictInstitutions] = useState("");
  const [referees, setReferees] = useState<RefereeItem[]>([
    { name: "", role: "", institution: "", relationship: "", contact: "" },
    { name: "", role: "", institution: "", relationship: "", contact: "" },
  ]);

  // Step 9
  const [declTruthful, setDeclTruthful] = useState(false);
  const [declIdConsent, setDeclIdConsent] = useState(false);
  const [declConduct, setDeclConduct] = useState(false);
  const [signatureName, setSignatureName] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) setTimezone(tz);
    } catch {
      // Keep UTC
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/mentor-apply")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const app = data.application;
        if (app) {
          setAppStatus(app.status || "draft");
          if (
            app.status === "declined" &&
            app.reapply_after &&
            new Date(app.reapply_after) > new Date()
          ) {
            setReapplyBlockedMsg(
              `Your previous application was declined. You may reapply after ${new Date(
                app.reapply_after
              ).toLocaleDateString()}.`
            );
          }
          setStep(Math.min(9, Math.max(1, app.current_step || 1)));
          if (app.primary_email) setPrimaryEmail(app.primary_email);
          if (app.secondary_email) setSecondaryEmail(app.secondary_email);
          if (app.academic_email) setAcademicEmail(app.academic_email);
          setAcademicVerified(Boolean(app.academic_email_verified));
          if (app.full_name) setFullName(app.full_name);
          if (app.display_first_name) setDisplayFirstName(app.display_first_name);
          if (app.phone) setPhone(app.phone);
          if (app.country) setCountry(app.country);
          if (Array.isArray(app.languages) && app.languages.length > 0) {
            setLanguagesText(app.languages.join(", "));
          }
          if (app.highest_degree) setHighestDegree(app.highest_degree);
          if (app.field) setField(app.field);
          if (app.institution) setInstitution(app.institution);
          if (app.institution_country) setInstitutionCountry(app.institution_country);
          if (app.degree_year) setDegreeYear(String(app.degree_year));
          if (app.current_role) setCurrentRole(app.current_role);
          if (app.employer) setEmployer(app.employer);
          if (Array.isArray(app.profile_links) && app.profile_links.length > 0) {
            setProfileLinks(app.profile_links);
          }
          if (Array.isArray(app.disciplines)) setDisciplines(app.disciplines);
          if (app.sub_fields) setSubFields(app.sub_fields);
          if (Array.isArray(app.methods)) setMethods(app.methods);
          if (Array.isArray(app.software)) setSoftware(app.software);
          if (Array.isArray(app.study_levels)) setStudyLevels(app.study_levels);
          if (Array.isArray(app.services_offered)) setServicesOffered(app.services_offered);
          if (app.supervision_years !== null && app.supervision_years !== undefined) {
            setSupervisionYears(String(app.supervision_years));
          }
          if (app.students_mentored_range) setStudentsMentoredRange(app.students_mentored_range);
          if (app.publications_range) setPublicationsRange(app.publications_range);
          if (Array.isArray(app.publication_links) && app.publication_links.length > 0) {
            setPublicationLinks(app.publication_links);
          }
          if (app.editing_coaching_experience) {
            setEditingExperience(app.editing_coaching_experience);
          }
          if (app.weekly_hours) setWeeklyHours(String(app.weekly_hours));
          if (app.max_students) setMaxStudents(String(app.max_students));
          if (app.preferred_times) setPreferredTimes(app.preferred_times);
          if (app.start_date) setStartDate(app.start_date);
          setTurnaroundCommit(Boolean(app.feedback_turnaround_commitment));
          if (app.conflict_institutions) setConflictInstitutions(app.conflict_institutions);
          setDeclTruthful(Boolean(app.declaration_truthful));
          setDeclIdConsent(Boolean(app.declaration_id_consent));
          setDeclConduct(Boolean(app.declaration_code_of_conduct));
          if (app.signature_name) setSignatureName(app.signature_name);
        }
        if (Array.isArray(data.qualifications)) {
          setQualifications(data.qualifications);
        }
        if (Array.isArray(data.documents)) {
          const deg = data.documents.find((d: UploadedDoc) => d.type === "degree_certificate");
          const cv = data.documents.find((d: UploadedDoc) => d.type === "cv");
          if (deg) setDegreeDoc(deg);
          if (cv) setCvDoc(cv);
        }
        if (data.answers && typeof data.answers === "object") {
          setAnswers((prev) => ({ ...prev, ...data.answers }));
        }
        if (Array.isArray(data.referees) && data.referees.length === 2) {
          setReferees(
            data.referees.map((r: any) => ({
              name: r.name || "",
              role: r.role || "",
              institution: r.institution || "",
              relationship: r.relationship || "",
              contact: r.contact || "",
            }))
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const buildDraftPayload = useCallback(
    (targetStep: number) => ({
      current_step: targetStep,
      primary_email: primaryEmail.trim(),
      secondary_email: secondaryEmail.trim(),
      academic_email: academicEmail.trim(),
      full_name: fullName.trim(),
      display_first_name: displayFirstName.trim(),
      phone: phone.trim(),
      country: country.trim(),
      timezone,
      languages: languagesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      highest_degree: highestDegree.trim(),
      field: field.trim(),
      institution: institution.trim(),
      institution_country: institutionCountry.trim(),
      degree_year: degreeYear ? Number(degreeYear) : null,
      current_role: currentRole.trim(),
      employer: employer.trim(),
      profile_links: profileLinks.map((l) => l.trim()).filter(Boolean),
      qualifications: qualifications.filter((q) => q.degree && q.institution),
      disciplines,
      sub_fields: subFields.trim(),
      methods,
      software,
      study_levels: studyLevels,
      services_offered: servicesOffered,
      supervision_years: supervisionYears !== "" ? Number(supervisionYears) : null,
      students_mentored_range: studentsMentoredRange,
      publications_range: publicationsRange,
      publication_links: publicationLinks.map((l) => l.trim()).filter(Boolean),
      editing_coaching_experience: editingExperience.trim(),
      weekly_hours: weeklyHours ? Number(weeklyHours) : null,
      max_students: maxStudents ? Number(maxStudents) : null,
      preferred_times: preferredTimes.trim(),
      start_date: startDate.trim(),
      feedback_turnaround_commitment: turnaroundCommit,
      conflict_institutions: conflictInstitutions.trim(),
      answers,
      referees: referees.filter((r) => r.name.trim() && r.institution.trim()),
      declaration_truthful: declTruthful,
      declaration_id_consent: declIdConsent,
      declaration_code_of_conduct: declConduct,
      signature_name: signatureName.trim(),
    }),
    [
      primaryEmail,
      secondaryEmail,
      academicEmail,
      fullName,
      displayFirstName,
      phone,
      country,
      timezone,
      languagesText,
      highestDegree,
      field,
      institution,
      institutionCountry,
      degreeYear,
      currentRole,
      employer,
      profileLinks,
      qualifications,
      disciplines,
      subFields,
      methods,
      software,
      studyLevels,
      servicesOffered,
      supervisionYears,
      studentsMentoredRange,
      publicationsRange,
      publicationLinks,
      editingExperience,
      weeklyHours,
      maxStudents,
      preferredTimes,
      startDate,
      turnaroundCommit,
      conflictInstitutions,
      answers,
      referees,
      declTruthful,
      declIdConsent,
      declConduct,
      signatureName,
    ]
  );

  const saveDraft = async (targetStep: number): Promise<boolean> => {
    setSaving(true);
    setSaveLabel("Saving...");
    try {
      const res = await fetch("/api/mentor-apply", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildDraftPayload(targetStep)),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to save progress.");
        setSaveLabel("");
        return false;
      }
      setSaveLabel("Progress saved");
      return true;
    } catch {
      setErrorMsg("Network error saving progress.");
      setSaveLabel("");
      return false;
    } finally {
      setSaving(false);
    }
  };

  function validateStep(currentStep: number): string | null {
    if (currentStep === 1) {
      if (!primaryEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(primaryEmail.trim())) {
        return "Please enter a valid primary email address.";
      }
      if (isDisposableEmail(primaryEmail)) {
        return "Disposable email addresses are not permitted.";
      }
      if (secondaryEmail.trim() && isDisposableEmail(secondaryEmail)) {
        return "Secondary email cannot use a disposable domain.";
      }
      if (academicEmail.trim() && isDisposableEmail(academicEmail)) {
        return "Academic email cannot use a disposable domain.";
      }
    }
    if (currentStep === 2) {
      if (fullName.trim().length < 2) return "Please enter your full name.";
      if (displayFirstName.trim().length < 2) return "Please enter the first name students will see.";
      if (phone.trim().length < 5) return "Please enter your phone or WhatsApp number.";
      if (country.trim().length < 2) return "Please enter your country.";
      if (!languagesText.trim()) return "Please list at least one language.";
    }
    if (currentStep === 3) {
      if (highestDegree.trim().length < 2) return "Please enter your highest degree.";
      if (field.trim().length < 2) return "Please enter your field of study.";
      if (institution.trim().length < 2) return "Please enter your awarding institution.";
      if (institutionCountry.trim().length < 2) return "Please enter the institution country.";
      const yr = Number(degreeYear);
      if (!degreeYear || !Number.isInteger(yr) || yr < 1950 || yr > 2030) {
        return "Please enter a valid graduation year.";
      }
      if (currentRole.trim().length < 2) return "Please enter your current role.";
      if (employer.trim().length < 2) return "Please enter your current employer or affiliation.";
      const validLinks = profileLinks.map((l) => l.trim()).filter((l) => /^https?:\/\//i.test(l));
      if (validLinks.length < 1) {
        return "Please provide at least one ORCID, Google Scholar, or LinkedIn URL starting with https://.";
      }
      if (!degreeDoc) {
        return "Please upload your degree certificate or academic transcript.";
      }
    }
    if (currentStep === 4) {
      if (disciplines.length === 0) return "Select at least one discipline.";
      if (subFields.trim().length < 2) return "Please list your sub-fields.";
      if (methods.length === 0) return "Select at least one research method.";
      if (software.length === 0) return "Select at least one software tool and proficiency level.";
      if (studyLevels.length === 0) return "Select at least one study level you can support.";
      if (servicesOffered.length === 0) return "Select at least one service you can offer.";
    }
    if (currentStep === 5) {
      if (supervisionYears === "" || Number(supervisionYears) < 0) {
        return "Enter your years of supervising or teaching.";
      }
      const pubLinks = publicationLinks.map((l) => l.trim()).filter((l) => /^https?:\/\//i.test(l));
      if (pubLinks.length < 1 || pubLinks.length > 3) {
        return "Provide 1 to 3 valid publication or portfolio URLs.";
      }
      if (editingExperience.trim().length < 20) {
        return "Please describe your editing or coaching experience (at least 20 characters).";
      }
      if (!cvDoc) {
        return "Please upload your academic CV.";
      }
    }
    if (currentStep === 6) {
      if (!weeklyHours || Number(weeklyHours) < 2) return "Please enter at least 2 hours per week.";
      if (!maxStudents || Number(maxStudents) < 1) return "Please enter maximum students at once.";
      if (preferredTimes.trim().length < 3) return "Please enter your preferred days and times.";
      if (!startDate.trim()) return "Please choose an available start date.";
      if (!turnaroundCommit) {
        return "Please confirm your commitment to return written feedback within the agreed time.";
      }
    }
    if (currentStep === 7) {
      for (const q of SCENARIO_QUESTIONS) {
        const wc = countWords(answers[q.key] || "");
        if (wc < 80 || wc > 250) {
          return `All four scenario answers must be between 80 and 250 words. Check "${q.label.slice(0, 40)}..." (currently ${wc} words).`;
        }
      }
    }
    if (currentStep === 8) {
      if (conflictInstitutions.trim().length < 2) {
        return "Please list institutions where you teach or supervise (or enter None).";
      }
      for (let i = 0; i < 2; i++) {
        const r = referees[i];
        if (!r || r.name.trim().length < 2 || r.role.trim().length < 2 || r.institution.trim().length < 2 || r.relationship.trim().length < 2) {
          return `Please complete name, role, institution, and relationship for Referee ${i + 1}.`;
        }
      }
    }
    return null;
  }

  const handleNext = async () => {
    setErrorMsg(null);
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    const nextStep = Math.min(9, step + 1);
    const ok = await saveDraft(nextStep);
    if (ok) setStep(nextStep);
  };

  const handleBack = async () => {
    setErrorMsg(null);
    const prevStep = Math.max(1, step - 1);
    await saveDraft(prevStep);
    setStep(prevStep);
  };

  const handleFileUpload = async (type: "degree_certificate" | "cv", file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    if (type === "degree_certificate") setUploadingDegree(true);
    else setUploadingCv(true);

    try {
      const form = new FormData();
      form.append("type", type);
      form.append("file", file);
      const res = await fetch("/api/mentor-apply/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Document upload failed.");
      } else if (data.document) {
        if (type === "degree_certificate") setDegreeDoc(data.document);
        else setCvDoc(data.document);
      }
    } catch {
      setErrorMsg("Network error uploading document.");
    } finally {
      if (type === "degree_certificate") setUploadingDegree(false);
      else setUploadingCv(false);
    }
  };

  const handleAcademicVerify = async () => {
    setErrorMsg(null);
    setAcademicVerifyMsg(null);
    setSendingAcadVerify(true);
    try {
      const saved = await saveDraft(step);
      if (!saved) return;
      const res = await fetch("/api/mentor-apply/academic-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ academicEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to send academic verification link.");
      } else {
        setAcademicVerifyMsg(data.message);
      }
    } finally {
      setSendingAcadVerify(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!declTruthful || !declIdConsent || !declConduct) {
      setErrorMsg("Please check all three required declarations.");
      return;
    }
    if (signatureName.trim().length < 2) {
      setErrorMsg("Please type your full name as your signature.");
      return;
    }
    if (!captchaToken) {
      setErrorMsg("Please complete the verification check.");
      return;
    }

    setSubmitting(true);
    try {
      await saveDraft(9);
      const res = await fetch("/api/mentor-apply/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...buildDraftPayload(9),
          captcha_token: captchaToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to submit application.");
        setSubmitting(false);
        return;
      }
      setAppStatus("submitted");
    } catch {
      setErrorMsg("Network error submitting application.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleArrayItem = (arr: string[], setArr: (v: string[]) => void, item: string) => {
    if (arr.includes(item)) setArr(arr.filter((x) => x !== item));
    else setArr([...arr, item]);
  };

  const toggleSoftware = (name: string) => {
    const exists = software.find((s) => s.name === name);
    if (exists) setSoftware(software.filter((s) => s.name !== name));
    else setSoftware([...software, { name, level: "Intermediate" }]);
  };

  if (loading) {
    return (
      <div className="p-8 bg-white border border-tone-rule text-xs text-tone-muted text-center">
        Loading your mentor application...
      </div>
    );
  }

  if (reapplyBlockedMsg) {
    return (
      <div className="p-8 bg-white border border-tone-rule space-y-4">
        <h1 className="font-serif text-2xl text-tone-heading">Reapplication Cooling-Off Period</h1>
        <p className="text-sm text-tone-muted">{reapplyBlockedMsg}</p>
        <Link href="/become-a-mentor" className="text-xs text-navy underline">
          Return to Mentor Overview
        </Link>
      </div>
    );
  }

  if (appStatus !== "draft" && appStatus !== "declined" && appStatus !== "withdrawn") {
    return (
      <div className="p-8 sm:p-10 bg-white border border-tone-rule space-y-5">
        <span className="text-xs font-semibold uppercase tracking-widest text-gold block">
          Application Status: {appStatus.replace(/_/g, " ")}
        </span>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-tone-heading">
          Your mentor application has been received
        </h1>
        <p className="text-sm text-tone-muted leading-relaxed">
          We have sent a confirmation to <strong>{primaryEmail}</strong>. Our academic team will review your qualifications, scenario responses, and documents and follow up by email.
        </p>
        <div className="p-4 bg-paper border border-tone-rule text-xs text-tone-body space-y-2">
          <strong className="block text-tone-heading">What happens next</strong>
          <Checklist
            items={[
              "Editorial review of your credentials and scenario responses.",
              "If shortlisted, you will be invited to complete identity verification and sign the mentor agreement.",
              "Referees are kept on file only and are never contacted.",
            ]}
          />
        </div>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-block px-5 py-2.5 bg-gold text-navy font-semibold text-xs hover:bg-gold/90"
          >
            Return to GradEdge
          </Link>
        </div>
      </div>
    );
  }

  const currentStepObj = APPLICATION_STEPS[step - 1];
  const progressPct = Math.round((step / APPLICATION_STEPS.length) * 100);

  return (
    <div className="bg-white border border-tone-rule">
      {/* Header & Progress Line */}
      <div className="p-6 border-b border-tone-rule bg-paper space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-gold block">
              Step {step} of {APPLICATION_STEPS.length}
            </span>
            <h1 className="font-serif text-xl sm:text-2xl font-medium text-tone-heading">
              {currentStepObj.title}
            </h1>
          </div>
          {saveLabel && (
            <span className="text-[11px] text-tone-muted font-mono">{saveLabel}</span>
          )}
        </div>

        <div className="w-full h-1.5 bg-tone-rule overflow-hidden" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-gold transition-all duration-200" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mx-6 mt-6 p-3.5 bg-burgundy/10 border-l-2 border-burgundy text-xs text-tone-heading"
        >
          {errorMsg}
        </div>
      )}

      <div className="p-6 sm:p-8 space-y-6 text-xs sm:text-sm">
        {/* STEP 1: ACCOUNT & EMAILS */}
        {step === 1 && (
          <div className="space-y-5">
            <p className="text-xs text-tone-muted leading-relaxed">
              Both personal and academic email addresses are accepted. Disposable email domains are blocked.
            </p>

            <div>
              <label htmlFor="primary_email" className="block font-medium text-tone-heading mb-1.5">
                Primary email *
              </label>
              <input
                id="primary_email"
                type="email"
                value={primaryEmail}
                onChange={(e) => setPrimaryEmail(e.target.value)}
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label htmlFor="secondary_email" className="block font-medium text-tone-heading mb-1.5">
                Secondary email (optional)
              </label>
              <input
                id="secondary_email"
                type="email"
                value={secondaryEmail}
                onChange={(e) => setSecondaryEmail(e.target.value)}
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>

            <div className="p-4 bg-paper border border-tone-rule space-y-3">
              <div>
                <label htmlFor="academic_email" className="block font-medium text-tone-heading mb-1.5">
                  Academic / institutional email (optional)
                </label>
                <input
                  id="academic_email"
                  type="email"
                  value={academicEmail}
                  onChange={(e) => setAcademicEmail(e.target.value)}
                  className="w-full border border-tone-rule bg-white px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
                <p className="text-[11px] text-tone-muted mt-1">
                  If provided, you can verify it for a reviewer badge. Never required.
                </p>
              </div>

              {academicVerified ? (
                <p className="text-xs font-medium text-emerald-700">
                  Academic email verified.
                </p>
              ) : (
                academicEmail.trim() &&
                isLikelyAcademicEmail(academicEmail) && (
                  <button
                    type="button"
                    disabled={sendingAcadVerify}
                    onClick={handleAcademicVerify}
                    className="px-4 py-2 border border-navy text-navy font-semibold text-xs hover:bg-white cursor-pointer"
                  >
                    {sendingAcadVerify ? "Sending verification link..." : "Send academic verification link"}
                  </button>
                )
              )}

              {academicVerifyMsg && (
                <p className="text-xs text-tone-heading">{academicVerifyMsg}</p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: ABOUT YOU */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="full_name" className="block font-medium text-tone-heading mb-1.5">
                  Full legal name *
                </label>
                <input
                  id="full_name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="display_first_name" className="block font-medium text-tone-heading mb-1.5">
                  First name students will see *
                </label>
                <input
                  id="display_first_name"
                  type="text"
                  value={displayFirstName}
                  onChange={(e) => setDisplayFirstName(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="phone" className="block font-medium text-tone-heading mb-1.5">
                  Phone or WhatsApp *
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="country" className="block font-medium text-tone-heading mb-1.5">
                  Country *
                </label>
                <input
                  id="country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div>
              <label htmlFor="languages" className="block font-medium text-tone-heading mb-1.5">
                Languages (comma-separated) *
              </label>
              <input
                id="languages"
                type="text"
                value={languagesText}
                onChange={(e) => setLanguagesText(e.target.value)}
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>
          </div>
        )}

        {/* STEP 3: QUALIFICATIONS */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="highest_degree" className="block font-medium text-tone-heading mb-1.5">
                  Highest degree *
                </label>
                <input
                  id="highest_degree"
                  type="text"
                  value={highestDegree}
                  onChange={(e) => setHighestDegree(e.target.value)}
                  placeholder="e.g. PhD in Economics"
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="field" className="block font-medium text-tone-heading mb-1.5">
                  Field *
                </label>
                <input
                  id="field"
                  type="text"
                  value={field}
                  onChange={(e) => setField(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="institution" className="block font-medium text-tone-heading mb-1.5">
                  Institution *
                </label>
                <input
                  id="institution"
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="institution_country" className="block font-medium text-tone-heading mb-1.5">
                  Institution country *
                </label>
                <input
                  id="institution_country"
                  type="text"
                  value={institutionCountry}
                  onChange={(e) => setInstitutionCountry(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="degree_year" className="block font-medium text-tone-heading mb-1.5">
                  Year awarded *
                </label>
                <input
                  id="degree_year"
                  type="number"
                  value={degreeYear}
                  onChange={(e) => setDegreeYear(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="current_role" className="block font-medium text-tone-heading mb-1.5">
                  Current role *
                </label>
                <input
                  id="current_role"
                  type="text"
                  value={currentRole}
                  onChange={(e) => setCurrentRole(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="employer" className="block font-medium text-tone-heading mb-1.5">
                  Current employer *
                </label>
                <input
                  id="employer"
                  type="text"
                  value={employer}
                  onChange={(e) => setEmployer(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-medium text-tone-heading">
                Academic or professional profile links (ORCID, Google Scholar, or LinkedIn) *
              </label>
              {profileLinks.map((lnk, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="url"
                    value={lnk}
                    onChange={(e) => {
                      const next = [...profileLinks];
                      next[idx] = e.target.value;
                      setProfileLinks(next);
                    }}
                    placeholder="https://orcid.org/0000-0000-0000-0000"
                    className="flex-1 border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                  />
                  {profileLinks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setProfileLinks(profileLinks.filter((_, i) => i !== idx))}
                      className="px-3 border border-tone-rule text-xs text-tone-muted hover:text-navy cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {profileLinks.length < 4 && (
                <button
                  type="button"
                  onClick={() => setProfileLinks([...profileLinks, ""])}
                  className="text-xs text-navy underline cursor-pointer"
                >
                  Add another profile link
                </button>
              )}
            </div>

            {/* Extra degrees */}
            <div className="space-y-2 pt-2 border-t border-tone-rule">
              <div className="flex items-center justify-between">
                <span className="font-medium text-tone-heading">Other degrees (optional)</span>
                <button
                  type="button"
                  onClick={() =>
                    setQualifications([
                      ...qualifications,
                      { degree: "", field: "", institution: "", institution_country: "", degree_year: null },
                    ])
                  }
                  className="text-xs text-navy underline cursor-pointer"
                >
                  Add another degree
                </button>
              </div>
              {qualifications.map((q, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 bg-paper border border-tone-rule">
                  <input
                    type="text"
                    placeholder="Degree"
                    value={q.degree}
                    onChange={(e) => {
                      const next = [...qualifications];
                      next[idx] = { ...next[idx], degree: e.target.value };
                      setQualifications(next);
                    }}
                    className="border border-tone-rule bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Field"
                    value={q.field}
                    onChange={(e) => {
                      const next = [...qualifications];
                      next[idx] = { ...next[idx], field: e.target.value };
                      setQualifications(next);
                    }}
                    className="border border-tone-rule bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Institution"
                    value={q.institution}
                    onChange={(e) => {
                      const next = [...qualifications];
                      next[idx] = { ...next[idx], institution: e.target.value };
                      setQualifications(next);
                    }}
                    className="border border-tone-rule bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setQualifications(qualifications.filter((_, i) => i !== idx))}
                    className="text-xs text-burgundy underline text-left sm:text-center cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {/* Degree Certificate Upload */}
            <div className="p-4 bg-paper border border-tone-rule space-y-2">
              <label htmlFor="degree_upload" className="block font-medium text-tone-heading">
                Degree certificate or official transcript (PDF, JPG, PNG, max 10 MB) *
              </label>
              <input
                id="degree_upload"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                disabled={uploadingDegree}
                onChange={(e) => handleFileUpload("degree_certificate", e.target.files?.[0] || null)}
                className="block w-full text-xs text-tone-muted"
              />
              {uploadingDegree && <p className="text-xs text-tone-muted">Uploading document...</p>}
              {degreeDoc && (
                <p className="text-xs text-emerald-700 font-medium">
                  Uploaded: {degreeDoc.file_name}
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 4: EXPERTISE */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <label className="block font-medium text-tone-heading mb-2">
                Main disciplines *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DISCIPLINE_OPTIONS.map((d) => (
                  <label key={d} className="flex items-center gap-2 p-2.5 border border-tone-rule bg-paper cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={disciplines.includes(d)}
                      onChange={() => toggleArrayItem(disciplines, setDisciplines, d)}
                    />
                    <span>{d}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="sub_fields" className="block font-medium text-tone-heading mb-1.5">
                Sub-fields and specialisms *
              </label>
              <input
                id="sub_fields"
                type="text"
                value={subFields}
                onChange={(e) => setSubFields(e.target.value)}
                placeholder="e.g. Health economics, panel econometrics, thematic synthesis"
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>

            <div>
              <label className="block font-medium text-tone-heading mb-2">
                Research methods *
              </label>
              <div className="flex flex-wrap gap-3">
                {METHOD_OPTIONS.map((m) => (
                  <label key={m} className="flex items-center gap-2 px-3 py-2 border border-tone-rule bg-paper cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={methods.includes(m)}
                      onChange={() => toggleArrayItem(methods, setMethods, m)}
                    />
                    <span>{m}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-medium text-tone-heading mb-2">
                Software and proficiency level *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SOFTWARE_OPTIONS.map((tool) => {
                  const selected = software.find((s) => s.name === tool);
                  return (
                    <div key={tool} className="flex items-center justify-between gap-2 p-2 border border-tone-rule bg-paper text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selected)}
                          onChange={() => toggleSoftware(tool)}
                        />
                        <span>{tool}</span>
                      </label>
                      {selected && (
                        <select
                          value={selected.level}
                          onChange={(e) => {
                            const lvl = e.target.value as SoftwareSkill["level"];
                            setSoftware(
                              software.map((s) => (s.name === tool ? { ...s, level: lvl } : s))
                            );
                          }}
                          className="border border-tone-rule bg-white px-2 py-1 text-xs"
                        >
                          <option value="Basic">Basic</option>
                          <option value="Intermediate">Intermediate</option>
                          <option value="Advanced">Advanced</option>
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block font-medium text-tone-heading mb-2">
                Study levels you can support *
              </label>
              <div className="flex flex-wrap gap-2">
                {STUDY_LEVEL_OPTIONS.map((lvl) => (
                  <label key={lvl} className="flex items-center gap-2 px-3 py-2 border border-tone-rule bg-paper cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={studyLevels.includes(lvl)}
                      onChange={() => toggleArrayItem(studyLevels, setStudyLevels, lvl)}
                    />
                    <span>{lvl}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-medium text-tone-heading mb-2">
                Services you can offer *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-2 border border-tone-rule bg-paper">
                {serviceOptions.map((svc) => (
                  <label key={svc} className="flex items-start gap-2 text-xs p-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={servicesOffered.includes(svc)}
                      onChange={() => toggleArrayItem(servicesOffered, setServicesOffered, svc)}
                    />
                    <span>{svc}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: EXPERIENCE */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="supervision_years" className="block font-medium text-tone-heading mb-1.5">
                  Years supervising or teaching *
                </label>
                <input
                  id="supervision_years"
                  type="number"
                  min={0}
                  value={supervisionYears}
                  onChange={(e) => setSupervisionYears(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="students_mentored" className="block font-medium text-tone-heading mb-1.5">
                  Students mentored *
                </label>
                <select
                  id="students_mentored"
                  value={studentsMentoredRange}
                  onChange={(e) => setStudentsMentoredRange(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                >
                  {STUDENTS_MENTORED_RANGES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="publications_range" className="block font-medium text-tone-heading mb-1.5">
                  Peer-reviewed publications *
                </label>
                <select
                  id="publications_range"
                  value={publicationsRange}
                  onChange={(e) => setPublicationsRange(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                >
                  {PUBLICATIONS_RANGES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-medium text-tone-heading">
                Publication or portfolio links (1 to 3 links) *
              </label>
              {publicationLinks.map((lnk, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="url"
                    value={lnk}
                    onChange={(e) => {
                      const next = [...publicationLinks];
                      next[idx] = e.target.value;
                      setPublicationLinks(next);
                    }}
                    placeholder="https://doi.org/..."
                    className="flex-1 border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                  />
                  {publicationLinks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPublicationLinks(publicationLinks.filter((_, i) => i !== idx))}
                      className="px-3 border border-tone-rule text-xs text-tone-muted cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {publicationLinks.length < 3 && (
                <button
                  type="button"
                  onClick={() => setPublicationLinks([...publicationLinks, ""])}
                  className="text-xs text-navy underline cursor-pointer"
                >
                  Add publication link
                </button>
              )}
            </div>

            <div>
              <label htmlFor="editing_experience" className="block font-medium text-tone-heading mb-1.5">
                Editing and coaching experience *
              </label>
              <textarea
                id="editing_experience"
                rows={4}
                value={editingExperience}
                onChange={(e) => setEditingExperience(e.target.value)}
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>

            <div className="p-4 bg-paper border border-tone-rule space-y-2">
              <label htmlFor="cv_upload" className="block font-medium text-tone-heading">
                Academic CV (PDF, JPG, PNG, max 10 MB) *
              </label>
              <input
                id="cv_upload"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                disabled={uploadingCv}
                onChange={(e) => handleFileUpload("cv", e.target.files?.[0] || null)}
                className="block w-full text-xs text-tone-muted"
              />
              {uploadingCv && <p className="text-xs text-tone-muted">Uploading CV...</p>}
              {cvDoc && (
                <p className="text-xs text-emerald-700 font-medium">
                  Uploaded: {cvDoc.file_name}
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 6: AVAILABILITY */}
        {step === 6 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="weekly_hours" className="block font-medium text-tone-heading mb-1.5">
                  Hours per week *
                </label>
                <input
                  id="weekly_hours"
                  type="number"
                  min={2}
                  max={60}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="max_students" className="block font-medium text-tone-heading mb-1.5">
                  Maximum students at once *
                </label>
                <input
                  id="max_students"
                  type="number"
                  min={1}
                  max={30}
                  value={maxStudents}
                  onChange={(e) => setMaxStudents(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="start_date" className="block font-medium text-tone-heading mb-1.5">
                  Available start date *
                </label>
                <input
                  id="start_date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div>
              <label htmlFor="preferred_times" className="block font-medium text-tone-heading mb-1.5">
                Preferred days and times *
              </label>
              <input
                id="preferred_times"
                type="text"
                value={preferredTimes}
                onChange={(e) => setPreferredTimes(e.target.value)}
                placeholder="e.g. Tuesday and Thursday evenings, Saturday mornings"
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3.5 border border-tone-rule bg-paper cursor-pointer text-xs">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={turnaroundCommit}
                onChange={(e) => setTurnaroundCommit(e.target.checked)}
              />
              <span>
                I commit to returning written feedback within the agreed turnaround window for each accepted milestone.
              </span>
            </label>
          </div>
        )}

        {/* STEP 7: FOUR WRITTEN SCENARIO ANSWERS */}
        {step === 7 && (
          <div className="space-y-6">
            <p className="text-xs text-tone-muted">
              Write between 80 and 250 words for each scenario below.
            </p>
            {SCENARIO_QUESTIONS.map((q) => {
              const text = answers[q.key] || "";
              const wc = countWords(text);
              const inRange = wc >= 80 && wc <= 250;
              return (
                <div key={q.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor={`ans_${q.key}`} className="font-medium text-tone-heading text-xs sm:text-sm">
                      {q.label} *
                    </label>
                    <span
                      className={`text-[11px] font-mono shrink-0 ${
                        inRange ? "text-emerald-700" : "text-tone-muted"
                      }`}
                    >
                      {wc} / 80-250 words
                    </span>
                  </div>
                  <textarea
                    id={`ans_${q.key}`}
                    rows={5}
                    value={text}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                    className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* STEP 8: CONFLICTS & REFEREES */}
        {step === 8 && (
          <div className="space-y-6">
            <div>
              <label htmlFor="conflict_institutions" className="block font-medium text-tone-heading mb-1.5">
                Institutions where you teach or supervise (so we never match you with your own students) *
              </label>
              <textarea
                id="conflict_institutions"
                rows={3}
                value={conflictInstitutions}
                onChange={(e) => setConflictInstitutions(e.target.value)}
                placeholder="List institution names, or enter None"
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>

            <div className="space-y-4">
              <div className="p-3.5 bg-paper border border-tone-rule text-xs text-tone-heading">
                We keep these for our records. We do not contact referees.
              </div>

              {referees.map((ref, idx) => (
                <div key={idx} className="p-4 border border-tone-rule space-y-3 bg-paper">
                  <span className="font-serif font-semibold text-sm text-tone-heading block">
                    Referee {idx + 1}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-tone-heading mb-1">
                        Full name *
                      </label>
                      <input
                        type="text"
                        value={ref.name}
                        onChange={(e) => {
                          const next = [...referees];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setReferees(next);
                        }}
                        className="w-full border border-tone-rule bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-tone-heading mb-1">
                        Role / Title *
                      </label>
                      <input
                        type="text"
                        value={ref.role}
                        onChange={(e) => {
                          const next = [...referees];
                          next[idx] = { ...next[idx], role: e.target.value };
                          setReferees(next);
                        }}
                        className="w-full border border-tone-rule bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-tone-heading mb-1">
                        Institution *
                      </label>
                      <input
                        type="text"
                        value={ref.institution}
                        onChange={(e) => {
                          const next = [...referees];
                          next[idx] = { ...next[idx], institution: e.target.value };
                          setReferees(next);
                        }}
                        className="w-full border border-tone-rule bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-tone-heading mb-1">
                        Relationship *
                      </label>
                      <input
                        type="text"
                        value={ref.relationship}
                        onChange={(e) => {
                          const next = [...referees];
                          next[idx] = { ...next[idx], relationship: e.target.value };
                          setReferees(next);
                        }}
                        className="w-full border border-tone-rule bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-tone-heading mb-1">
                      Contact email or phone (optional)
                    </label>
                    <input
                      type="text"
                      value={ref.contact}
                      onChange={(e) => {
                        const next = [...referees];
                        next[idx] = { ...next[idx], contact: e.target.value };
                        setReferees(next);
                      }}
                      className="w-full border border-tone-rule bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 9: DECLARATIONS & SUBMIT */}
        {step === 9 && (
          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="flex items-start gap-2.5 p-3 border border-tone-rule bg-paper cursor-pointer text-xs">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={declTruthful}
                onChange={(e) => setDeclTruthful(e.target.checked)}
              />
              <span>
                I confirm that all information, qualifications, and documents provided in this application are truthful and accurate.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 border border-tone-rule bg-paper cursor-pointer text-xs">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={declIdConsent}
                onChange={(e) => setDeclIdConsent(e.target.checked)}
              />
              <span>
                I consent to identity verification (if shortlisted) and processing of my application data in accordance with the GradEdge Privacy Policy.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 border border-tone-rule bg-paper cursor-pointer text-xs">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={declConduct}
                onChange={(e) => setDeclConduct(e.target.checked)}
              />
              <span>
                I agree to follow the{" "}
                <Link
                  href="/legal/mentor-code-of-conduct"
                  target="_blank"
                  className="text-navy underline"
                >
                  GradEdge Mentor Code of Conduct
                </Link>
                .
              </span>
            </label>

            <div>
              <label htmlFor="signature_name" className="block font-medium text-tone-heading mb-1.5">
                Typed full name (signature) *
              </label>
              <input
                id="signature_name"
                type="text"
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                placeholder="Type your full name"
                className="w-full border border-tone-rule bg-paper px-3 py-2 text-tone-heading focus:outline-none focus:border-gold"
              />
            </div>

            {/* CAPTCHA Adapter UI */}
            <div className="p-4 border border-tone-rule bg-paper space-y-2">
              <span className="block text-xs font-medium text-tone-heading">
                Verification check *
              </span>
              {captchaSiteKey ? (
                <div className="text-xs text-tone-muted">
                  <input
                    type="text"
                    value={captchaToken}
                    onChange={(e) => setCaptchaToken(e.target.value)}
                    placeholder="Enter verification token"
                    className="w-full border border-tone-rule bg-white px-3 py-2 text-xs"
                  />
                </div>
              ) : (
                <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(captchaToken)}
                    onChange={(e) =>
                      setCaptchaToken(e.target.checked ? `mock-captcha-${Date.now()}` : "")
                    }
                  />
                  <span>
                    I am not a robot{" "}
                    <span className="text-tone-muted font-mono">
                      (MOCK CAPTCHA stub — real key not configured)
                    </span>
                  </span>
                </label>
              )}
            </div>

            <div className="pt-4 border-t border-tone-rule flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleBack}
                disabled={saving || submitting}
                className="px-5 py-2.5 border border-tone-rule bg-white text-navy font-semibold text-xs hover:bg-paper cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={submitting || saving}
                className="px-6 py-2.5 bg-gold text-navy font-semibold text-xs sm:text-sm hover:bg-gold/90 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Submitting Application..." : "Submit Application"}
              </button>
            </div>
          </form>
        )}

        {/* Navigation Footer for Steps 1-8 */}
        {step < 9 && (
          <div className="pt-4 border-t border-tone-rule flex items-center justify-between gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                disabled={saving}
                className="px-5 py-2.5 border border-tone-rule bg-white text-navy font-semibold text-xs hover:bg-paper cursor-pointer"
              >
                Back
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={saving}
              className="px-6 py-2.5 bg-gold text-navy font-semibold text-xs sm:text-sm hover:bg-gold/90 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Next"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

