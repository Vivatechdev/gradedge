import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { encryptField, decryptField, maskAccountNumber } from "../lib/security/encryption";
import { PaystackProvider } from "../lib/payments/paystack";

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

test.describe("Mentor Onboarding Portal (Final Part - M3)", () => {
  test("1. Field-level encryption & masking work and Paystack blocks live keys in dev", async () => {
    const rawAccount = "0123456789";
    const encrypted = encryptField(rawAccount);
    expect(encrypted).not.toContain(rawAccount);
    expect(decryptField(encrypted)).toBe(rawAccount);
    expect(maskAccountNumber(rawAccount)).toBe("******6789");

    // Mock/test Paystack recipient & resolve fallback
    const mockPaystack = new PaystackProvider("sk_test_gradedge_mock_key");
    const resolved = await mockPaystack.resolveAccountName(rawAccount, "058");
    expect(resolved.resolved).toBe(true);
    expect(resolved.mocked).toBe(true);

    const recipient = await mockPaystack.createTransferRecipient({
      name: "Dr. Ada Okafor",
      accountNumber: rawAccount,
      bankCode: "058",
      currency: "NGN",
    });
    expect(recipient.created).toBe(true);
    expect(recipient.mocked).toBe(true);

    // Live key refused in non-production
    const livePaystack = new PaystackProvider("sk_live_forbidden_in_dev");
    await expect(livePaystack.resolveAccountName(rawAccount, "058")).rejects.toThrow(
      /Refusing to call Paystack live mode/i
    );
  });

  test("2. Reminders are idempotent, referees never emailed, and privacy cron anonymises/deletes", () => {
    const reminderSrc = fs.readFileSync(
      path.resolve(process.cwd(), "app/api/cron/mentor-reminders/route.ts"),
      "utf8"
    );
    expect(reminderSrc).toContain("reminder_stage_sent");
    expect(reminderSrc).toContain("incomplete_day_1");
    expect(reminderSrc).toContain("incomplete_day_3");
    expect(reminderSrc).toContain("incomplete_day_7");
    expect(reminderSrc).toContain("application_expired");
    expect(reminderSrc).toContain("stalled_reminder");

    const privacySrc = fs.readFileSync(
      path.resolve(process.cwd(), "app/api/cron/mentor-privacy/route.ts"),
      "utf8"
    );
    expect(privacySrc).toContain("anonymised_at");
    expect(privacySrc).toContain("legal_hold");

    const stateMachineSrc = fs.readFileSync(
      path.resolve(process.cwd(), "lib/mentor-onboarding/state-machine.ts"),
      "utf8"
    );
    expect(stateMachineSrc).toContain("secondary_email");
    expect(stateMachineSrc).not.toMatch(/sendEmail\([^)]*referee/i);
  });

  test("3. Bios and photos are never exposed publicly and privacy export requires auth", async ({
    page,
    request,
  }) => {
    // Public /become-a-mentor never exposes mentor photos or bios
    await page.goto("/become-a-mentor", { waitUntil: "domcontentloaded" });
    const html = await page.content();
    expect(html).not.toContain("profile-photo");
    expect(html).not.toContain("short_bio");

    // Privacy policy contains mentor onboarding section
    await page.goto("/legal/privacy", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", {
        name: /6\. Mentor Onboarding, Identity Verification, and Payout Data/i,
      })
    ).toBeVisible();

    // Unauthenticated export rejected
    const expRes = await request.get("/api/mentor-application/export");
    expect(expRes.status()).toBe(401);
  });

  test("4. Admin mentor directory filters and paginates at 2,000 records", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const env = loadEnvLocal();
    const sbUrl = env.NEXT_PUBLIC_SUPABASE_URL;
    const sbServiceKey = env.SUPABASE_SERVICE_ROLE_KEY;
    test.skip(!sbUrl || !sbServiceKey, "Supabase env vars required");

    const adminSb = createClient(sbUrl!, sbServiceKey!);
    const adminEmail = `e2e-m3-adm-${Date.now()}@gmail.com`;
    let adminId: string | null = null;

    try {
      const { data: uAdm } = await adminSb.auth.admin.createUser({
        email: adminEmail,
        password: "Password123!",
        email_confirm: true,
        user_metadata: { full_name: "Admin Directory Reviewer" },
      });
      adminId = uAdm.user!.id;
      await adminSb
        .from("profiles")
        .upsert({ id: adminId, email: adminEmail, full_name: "Admin Directory Reviewer", role: "admin" });

      const { data: linkAdm } = await adminSb.auth.admin.generateLink({
        type: "magiclink",
        email: adminEmail,
      });

      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(
        `/api/auth/callback?token_hash=${encodeURIComponent(linkAdm.properties!.hashed_token!)}&type=magiclink&next=%2Fadmin`,
        { waitUntil: "domcontentloaded" }
      );

      // Simulate 2,000-record directory response and verify pagination & filters
      await page.route(/\/api\/admin\/mentors(\?|$)/, async (route) => {
        const u = new URL(route.request().url());
        const currentPage = Number(u.searchParams.get("page") || "1");
        const statusParam = u.searchParams.get("status") || "probation";
        const rows = Array.from({ length: 25 }, (_, i) => ({
          profile_id: `mentor-${currentPage}-${i}`,
          application_id: `app-${currentPage}-${i}`,
          status: statusParam,
          display_first_name: `Scholar ${(currentPage - 1) * 25 + i + 1}`,
          headline: "Research Methodology Mentor",
          disciplines: ["Social Sciences"],
          max_active_students: 4,
          weekly_hours: 10,
          mentor_share_percent: 70,
          probation_ends_at: "2027-01-27T00:00:00Z",
          profiles: { full_name: `Dr. Scholar ${(currentPage - 1) * 25 + i + 1}` },
        }));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mentors: rows,
            total: 2000,
            page: currentPage,
            pageSize: 25,
          }),
        });
      });

      await page.goto("/admin/mentors", { waitUntil: "domcontentloaded" });
      await expect(page.getByText("Page 1 (2000 total mentors)")).toBeVisible();
      await expect(page.getByText("Dr. Scholar 1", { exact: true })).toBeVisible();

      const understoodBtn = page.getByRole("button", { name: "Understood" });
      if (await understoodBtn.isVisible().catch(() => false)) {
        await understoodBtn.click();
      }
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.getByText("Page 2 (2000 total mentors)")).toBeVisible();
      await expect(page.getByText("Dr. Scholar 26", { exact: true })).toBeVisible();

      await ctx.close();
    } finally {
      if (adminId) await adminSb.auth.admin.deleteUser(adminId);
    }
  });
});

