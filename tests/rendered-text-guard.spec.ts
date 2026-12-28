import { test, expect } from "@playwright/test";

const ROUTES = [
  "/",
  "/services",
  "/services/dissertation-thesis-mentoring",
  "/services/quantitative-data-analysis",
  "/services/academic-editing-proofreading",
  "/pricing",
  "/membership",
  "/membership/join",
  "/subjects",
  "/subjects/social-sciences",
  "/blog",
  "/about",
  "/faq",
  "/contact",
  "/book",
  "/login",
  "/register",
  "/student",
  "/admin",
  "/mentor",
];

const FORBIDDEN_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "HTML named entity", re: /&[a-zA-Z]{2,12};/ },
  { name: "HTML numeric entity", re: /&#[0-9]{1,6};|&#x[0-9a-fA-F]{1,6};/ },
  { name: "Escaped unicode", re: /\\u2713|\\u2014/ },
  { name: "Mojibake", re: /â€™|â€œ|Ã©|â€”/ },
  { name: "Template artifact", re: /\[object Object\]|\{\{[^}]*\}\}|lorem ipsum/i },
  { name: "Literal undefined/NaN", re: /\b(?:undefined|NaN)\b/ },
  { name: "Raw markdown bold/heading", re: /\*\*[^*\n]{2,}\*\*|^##\s+/m },
];

for (const route of ROUTES) {
  test(`rendered text clean on ${route}`, async ({ page }) => {
    const res = await page.goto(route, { waitUntil: "domcontentloaded" });
    expect(res?.status()).toBeLessThan(500);

    const text = await page.evaluate(() => document.body?.innerText || "");
    expect(text.trim().length).toBeGreaterThan(20);

    for (const { name, re } of FORBIDDEN_PATTERNS) {
      const match = text.match(re);
      expect(
        match,
        `Found ${name} (${match?.[0]}) on route ${route}`
      ).toBeNull();
    }
  });
}

