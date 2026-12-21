import { existsSync, mkdirSync, readdirSync, rmSync, copyFileSync, statSync, writeFileSync, readFileSync } from "node:fs";
import { join, relative, extname, basename } from "node:path";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "ai-upload");

const IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "out",
  "private",
  "ai-upload",
]);

const IGNORE_FILES = new Set([".DS_Store", "Thumbs.db"]);

function ensureDir(dirPath) {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
  }
}

function buildTree(dir, prefix = "") {
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => {
      if (entry.isDirectory()) return !IGNORE_DIRS.has(entry.name);
      if (IGNORE_FILES.has(entry.name)) return false;
      if (entry.name.startsWith(".env") && entry.name !== ".env.example") return false;
      return true;
    })
    .sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  let output = "";
  entries.forEach((entry, idx) => {
    const isLast = idx === entries.length - 1;
    const connector = isLast ? "└── " : "├── ";
    output += `${prefix}${connector}${entry.name}${entry.isDirectory() ? "/" : ""}\n`;
    if (entry.isDirectory()) {
      const nextPrefix = prefix + (isLast ? "    " : "│   ");
      output += buildTree(join(dir, entry.name), nextPrefix);
    }
  });
  return output;
}

function copyFiltered(srcDir, destDir, allowedExts) {
  if (!existsSync(srcDir)) return;
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = join(srcDir, entry.name);
    const destPath = join(destDir, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) {
        copyFiltered(srcPath, destPath, allowedExts);
      }
    } else if (allowedExts.has(extname(entry.name))) {
      ensureDir(destDir);
      copyFileSync(srcPath, destPath);
    }
  }
}

// Preserve existing REVIEW_REQUEST.md if present
const reviewRequestPath = join(OUT_DIR, "REVIEW_REQUEST.md");
const savedReviewRequest = existsSync(reviewRequestPath)
  ? readFileSync(reviewRequestPath, "utf8")
  : [
      "# Review Request",
      "- Phase: ",
      "- Goal: ",
      "- Specific questions or bugs: ",
      "",
    ].join("\n");

// Rebuild ai-upload/
rmSync(OUT_DIR, { recursive: true, force: true });
ensureDir(OUT_DIR);

// 1. Write FILE_TREE.txt & REVIEW_REQUEST.md
const tree = `${basename(ROOT)}/\n${buildTree(ROOT)}`;
writeFileSync(join(OUT_DIR, "FILE_TREE.txt"), tree, "utf8");
writeFileSync(reviewRequestPath, savedReviewRequest, "utf8");

// 2. Copy root context files
for (const file of ["AGENTS.md", ".env.example"]) {
  const src = join(ROOT, file);
  if (existsSync(src) && statSync(src).isFile()) {
    copyFileSync(src, join(OUT_DIR, file));
  }
}

// 3. Copy docs/
copyFiltered(join(ROOT, "docs"), join(OUT_DIR, "docs"), new Set([".md"]));

// 4. Copy clean source folders
copyFiltered(join(ROOT, "packages", "shared", "src"), join(OUT_DIR, "shared-src"), new Set([".ts"]));
copyFiltered(join(ROOT, "apps", "api", "src"), join(OUT_DIR, "api-src"), new Set([".ts"]));
copyFiltered(join(ROOT, "apps", "web", "src"), join(OUT_DIR, "web-src"), new Set([".ts", ".tsx"]));

// 5. Copy Prisma schema if present
const prismaSchema = join(ROOT, "apps", "api", "prisma", "schema.prisma");
if (existsSync(prismaSchema)) {
  ensureDir(join(OUT_DIR, "api-src", "prisma"));
  copyFileSync(prismaSchema, join(OUT_DIR, "api-src", "prisma", "schema.prisma"));
}

console.log(`Packed clean review bundle into ${relative(ROOT, OUT_DIR)}/`);
