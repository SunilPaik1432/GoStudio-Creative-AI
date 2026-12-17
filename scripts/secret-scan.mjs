import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(["node_modules", ".next", ".git", ".data", "playwright-report", "test-results"]);
const IGNORE_FILES = new Set(["package-lock.json", ".env.example"]);

const SECRET_PATTERNS = [
  { name: "fal API key literal", regex: /\bfal_[a-zA-Z0-9_-]{16,}\b/g },
  { name: "AWS Access Key ID", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "Private Key Block", regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { name: "Hardcoded server credential assignment", regex: /(?:FAL_KEY|GOSTUDIO_MEDIA_KEY|REVIEWER_PASSWORD)\s*[:=]\s*["'][a-zA-Z0-9:_-]{12,}["']/g },
];

const gitignorePath = path.join(ROOT, ".gitignore");
const gitignoreContent = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, "utf8") : "";
const gitignoreLines = new Set(
  gitignoreContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
);

const findings = [];

if (!gitignoreLines.has(".env") || !gitignoreLines.has(".env.local")) {
  findings.push({ file: ".gitignore", rule: ".env and .env.local must be listed in .gitignore" });
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else {
      if (IGNORE_FILES.has(entry.name) || /\.(png|jpe?g|webp|mp4|webm|ico|woff2?)$/i.test(entry.name)) {
        continue;
      }
      // Local .env.local is expected for developer configuration when safely gitignored
      if (entry.name === ".env.local") {
        continue;
      }
      if (entry.name === ".env") {
        findings.push({ file: path.relative(ROOT, fullPath), rule: "Unexpected .env file in root (use .env.local)" });
        continue;
      }
      const content = fs.readFileSync(fullPath, "utf8");
      for (const pat of SECRET_PATTERNS) {
        if (pat.regex.test(content)) {
          findings.push({ file: path.relative(ROOT, fullPath), rule: pat.name });
        }
        pat.regex.lastIndex = 0;
      }
    }
  }
}

walk(ROOT);

if (findings.length > 0) {
  console.error("Secret scan failed! Potential secrets detected:");
  for (const f of findings) {
    console.error(` - ${f.file}: ${f.rule}`);
  }
  process.exit(1);
}

console.log("Secret scan passed: 0 committed/source secrets found (.env.local safely gitignored).");
