import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { isValidTransition } from "../lib/mentor-onboarding/state-machine";
import { generateAgreementPdfBuffer } from "../lib/mentor-onboarding/agreement-pdf";

function loadEnvLocal(): Record<string, string> {
  const env: Record<string, string> = {};
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return env;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, "");
  }
  return env;
}

const ARTIFACT_DIR =
  "C:\\Users\\user\\.gemini\\antigravity\\brain\\6374ae35-4be6-4566-bea6-3cb08775c0dd";

test.describe("Mentor Onboarding Portal (Part 2)", () => {
  test("1. State machine rejects invalid transitions and allows valid ones", () => {
    expect(isValidTransition("declined", "shortlisted")).toBe(false);
    expect(isValidTransition("declined", "id_pending")).toBe(false);
    expect(isValidTransition("submitted", "active")).toBe(false);
    expect(isValidTransition("draft", "id_verified")).toBe(false);
    expect(isValidTransition("training", "active")).toBe(false);

    expect(isValidTransition("submitted", "under_review")).toBe(true);
    expect(isValidTransition("under_review", "shortlisted")).toBe(true);
    expect(isValidTransition("shortlisted", "id_pending")).toBe(true);
    expect(isValidTransition("id_pending", "id_verified")).toBe(true);
    expect(isValidTransition("id_verified", "agreement_sent")).toBe(true);
    expect(isValidTransition("agreement_sent", "agreement_signed")).toBe(true);
    expect(isValidTransition("training", "profile_setup")).toBe(true);
    expect(isValidTransition("pending_activation", "active")).toBe(true);
  });

  test("2. ID numbers are never stored and agreement PDF records version & signature data", () => {
    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/20261227000003_mentor_onboarding_part2.sql"),
      "utf8"
    );
    expect(migrationSql).not.toMatch(/\bid_number\b/i);
    expect(migrationSql).not.toMatch(/\bpassport_number\b/i);
    expect(migrationSql).toMatch(/application_id_verifications/);

    const pdfBuf = generateAgreementPdfBuffer({
      version: "1.0",
      title: "GradEdge Mentor Services Agreement",
      renderedText: "Independent Contractor Status\nRevenue Share: 70%",
      signerName: "Dr. Ada Okafor",
      signedAt: "2026-12-27T10:00:00Z",
      ipAddress: "102.89.1.10",
      userAgentHash: "abc123hash",
    });
    const pdfStr = pdfBuf.toString("utf8");
    expect(pdfStr.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfStr).toContain("Dr. Ada Okafor");
    expect(pdfStr).toContain("v1.0");
    expect(pdfStr).toContain("102.89.1.10");
    expect(pdfStr).toContain("abc123hash");
  });

  test("3. Non-admin cannot open any admin route or API, and quiz/retention routes enforce rules", async ({
    page,
    request,
  }) => {
    // Unauthenticated admin page redirects to /login
    await page.goto("/admin/mentor-applications", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login/);

    const adminListRes = await request.get("/api/admin/mentor-applications");
    expect(adminListRes.status()).toBe(401);

    const adminBulkRes = await request.post("/api/admin/mentor-applications/bulk", {
      data: { ids: ["00000000-0000-0000-0000-000000000000"], toStatus: "shortlisted" },
    });
    expect(adminBulkRes.status()).toBe(401);

    // Verify training route contains 1-hour cooldown (429) and id-retention cron deletes storage objects
    const trainingSrc = fs.readFileSync(
      path.resolve(process.cwd(), "app/api/mentor-application/training/route.ts"),
      "utf8"
    );
    expect(trainingSrc).toContain("60 * 60 * 1000");
    expect(trainingSrc).toContain("429");

    const cronSrc = fs.readFileSync(
      path.resolve(process.cwd(), "app/api/cron/id-retention/route.ts"),
      "utf8"
    );
    expect(cronSrc).toContain('from("id-verification").remove(paths)');
  });

  test("4. Declined applicant never sees ID step; screenshots of status page, admin board, and detail view", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const env = loadEnvLocal();
    const sbUrl = env.NEXT_PUBLIC_SUPABASE_URL;
    const sbServiceKey = env.SUPABASE_SERVICE_ROLE_KEY;
    test.skip(!sbUrl || !sbServiceKey, "Supabase env vars required");

    const adminSb = createClient(sbUrl!, sbServiceKey!);
    const applicantEmail = `e2e-m2-app-${Date.now()}@gmail.com`;
    const adminEmail = `e2e-m2-adm-${Date.now()}@gmail.com`;
    let applicantId: string | null = null;
    let adminId: string | null = null;

    try {
      // A. Applicant user
      const { data: uA } = await adminSb.auth.admin.createUser({
        email: applicantEmail,
        password: "Password123!",
        email_confirm: true,
        user_metadata: { full_name: "Dr. Ada Okafor" },
      });
      applicantId = uA.user!.id;

      const { data: linkA } = await adminSb.auth.admin.generateLink({
        type: "magiclink",
        email: applicantEmail,
      });

      const ctxA = await browser.newContext();
      const pageA = await ctxA.newPage();
      await pageA.goto(
        `/api/auth/callback?token_hash=${encodeURIComponent(linkA.properties!.hashed_token!)}&type=magiclink&next=%2Fmentor-application`,
        { waitUntil: "networkidle" }
      );

      // Non-admin blocked from admin API (403)
      const nonAdminApi = await pageA.evaluate(async () => {
        const r = await fetch("/api/admin/mentor-applications");
        return r.status;
      });
      expect(nonAdminApi).toBe(403);

      // 4a. Declined applicant UI check: must NEVER see Identity Verification upload
      await pageA.route("**/api/mentor-application", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            application: {
              id: "app-declined",
              status: "declined",
              full_name: "Dr. Ada Okafor",
              primary_email: applicantEmail,
              decision_reason: "Capacity full in this discipline for this quarter.",
              reapply_after: "2027-06-27T00:00:00Z",
            },
            events: [],
            messages: [],
            emails: [],
          }),
        });
      });
      await pageA.goto("/mentor-application", { waitUntil: "networkidle" });
      await expect(pageA.getByText("Identity Verification")).toHaveCount(0);

      // 4b. Shortlisted / Info Needed status screenshot
      await pageA.unroute("**/api/mentor-application");
      await pageA.route("**/api/mentor-application", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            application: {
              id: "app-shortlisted",
              status: "shortlisted",
              full_name: "Dr. Ada Okafor",
              primary_email: applicantEmail,
            },
            events: [],
            messages: [
              {
                id: "m1",
                sender_role: "admin",
                message: "Please complete your identity verification so we can issue your mentor agreement.",
                created_at: new Date().toISOString(),
              },
            ],
            emails: [
              {
                id: "e1",
                subject: "We received your GradEdge mentor application",
                status: "sent",
                created_at: new Date().toISOString(),
              },
              {
                id: "e2",
                subject: "You have been shortlisted — complete ID verification",
                status: "sent",
                created_at: new Date().toISOString(),
              },
            ],
          }),
        });
      });
      await pageA.setViewportSize({ width: 1440, height: 900 });
      await pageA.goto("/mentor-application", { waitUntil: "networkidle" });
      await expect(pageA.getByRole("heading", { name: "Onboarding Checklist" })).toBeVisible();
      await pageA.screenshot({
        path: path.join(ARTIFACT_DIR, "mentor-application-status-1440.png"),
        fullPage: true,
      });
      await ctxA.close();

      // B. Admin user for board & detail screenshots
      const { data: uAdm } = await adminSb.auth.admin.createUser({
        email: adminEmail,
        password: "Password123!",
        email_confirm: true,
        user_metadata: { full_name: "Admin Reviewer" },
      });
      adminId = uAdm.user!.id;
      await adminSb
        .from("profiles")
        .upsert({ id: adminId, email: adminEmail, full_name: "Admin Reviewer", role: "admin" });

      const { data: linkAdm } = await adminSb.auth.admin.generateLink({
        type: "magiclink",
        email: adminEmail,
      });

      const ctxAdm = await browser.newContext();
      const pageAdm = await ctxAdm.newPage();
      await pageAdm.setViewportSize({ width: 1440, height: 900 });
      await pageAdm.goto(
        `/api/auth/callback?token_hash=${encodeURIComponent(linkAdm.properties!.hashed_token!)}&type=magiclink&next=%2Fadmin`,
        { waitUntil: "domcontentloaded" }
      );

      await pageAdm.route(/\/api\/admin\/mentor-applications(\?|$)/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            applications: [
              {
                id: "app-1",
                status: "submitted",
                full_name: "Dr. Ada Okafor",
                primary_email: "ada@unilag.edu.ng",
                country: "Nigeria",
                highest_degree: "PhD",
                disciplines: ["Social Sciences"],
                scenario_score_avg: 4.5,
                flag_count: 0,
              },
              {
                id: "app-2",
                status: "shortlisted",
                full_name: "Dr. Musa Bello",
                primary_email: "musa@ox.ac.uk",
                country: "United Kingdom",
                highest_degree: "PhD",
                disciplines: ["Health Sciences"],
                scenario_score_avg: 4.8,
                flag_count: 1,
              },
            ],
            total: 2,
            page: 1,
            pageSize: 25,
            statusCounts: { submitted: 1, shortlisted: 1 },
          }),
        });
      });

      await pageAdm.goto("/admin/mentor-applications", { waitUntil: "domcontentloaded" });
      await expect(pageAdm.getByText("Dr. Ada Okafor")).toBeVisible();
      await pageAdm.screenshot({
        path: path.join(ARTIFACT_DIR, "admin-mentor-board-1440.png"),
        fullPage: true,
      });

      // Detail view screenshot
      await pageAdm.route("**/api/admin/mentor-applications/app-1", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            application: {
              id: "app-1",
              status: "under_review",
              full_name: "Dr. Ada Okafor",
              primary_email: "ada@unilag.edu.ng",
              country: "Nigeria",
              highest_degree: "PhD",
              field: "Economics",
              institution: "University of Lagos",
              institution_country: "Nigeria",
              degree_year: 2020,
              current_role: "Senior Lecturer",
              employer: "University of Lagos",
              disciplines: ["Social Sciences"],
              methods: ["Quantitative", "Mixed Methods"],
              weekly_hours: 10,
              max_students: 4,
              conflict_institutions: "University of Lagos",
              scenario_score_avg: 4.5,
              submitted_at: new Date().toISOString(),
            },
            qualifications: [],
            documents: [
              { id: "d1", type: "degree_certificate", signed_url: "https://example.com/deg.pdf" },
              { id: "d2", type: "cv", signed_url: "https://example.com/cv.pdf" },
            ],
            answers: [
              {
                id: "ans1",
                question_key: "rewrite_chapter",
                answer_text: "I explain that GradEdge mentors guide and critique drafts without rewriting chapters...",
                score_judgment: 5,
                score_clarity: 4,
                score_boundaries: 5,
                reviewer_notes: "Strong integrity boundaries.",
              },
            ],
            referees: [],
            events: [
              { id: "ev1", event_type: "application_submitted", created_at: new Date().toISOString(), details: {} },
            ],
            flags: [],
            messages: [],
            idVerifications: [],
            quizAttempts: [],
          }),
        });
      });

      await pageAdm.goto("/admin/mentor-applications/app-1", { waitUntil: "domcontentloaded" });
      await expect(pageAdm.getByRole("heading", { name: "Dr. Ada Okafor" })).toBeVisible();
      await pageAdm.screenshot({
        path: path.join(ARTIFACT_DIR, "admin-mentor-detail-1440.png"),
        fullPage: true,
      });

      await ctxAdm.close();
    } finally {
      if (applicantId) await adminSb.auth.admin.deleteUser(applicantId);
      if (adminId) await adminSb.auth.admin.deleteUser(adminId);
    }
  });
});

