import fs from "fs";
import path from "path";

const ROOTS = ["app", "components", "lib"];
const ENTITY_IN_STRING_RE =
  /(["'`])(?:(?=(\\?))\2.)*?&(?:[a-zA-Z]{2,12}|#[0-9]{1,6}|#x[0-9a-fA-F]{1,6});(?:(?=(\\?))\3.)*?\1/;
const CHECKMARK_ENTITY_RE = /&check;|&#10003;|&#x2713;|\\u2713/;

function walk(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      out.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const violations: string[] = [];

for (const root of ROOTS) {
  for (const file of walk(root)) {
    const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
    // Email HTML builders intentionally emit HTML entities for email clients
    if (rel.startsWith("lib/email/")) continue;

    const lines = fs.readFileSync(file, "utf8").split("\n");
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("/*")) return;

      if (CHECKMARK_ENTITY_RE.test(line)) {
        violations.push(`${rel}:${idx + 1} [checkmark-entity] ${trimmed.slice(0, 120)}`);
        return;
      }

      // Skip JSX lines containing HTML tags where quotes are attributes, not string copy
      const withoutJsxTags = line.replace(/<[^>]+>/g, " ");
      if (ENTITY_IN_STRING_RE.test(withoutJsxTags) && !/\.replace\(/.test(withoutJsxTags)) {
        violations.push(`${rel}:${idx + 1} [entity-in-string] ${trimmed.slice(0, 120)}`);
      }
    });
  }
}

if (violations.length > 0) {
  console.error("HTML entity guard failed:\n" + violations.join("\n"));
  process.exit(1);
}

console.log("HTML entity guard passed: 0 entity literals or checkmark entities found.");

