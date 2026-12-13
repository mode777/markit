import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const distDirectory = fileURLToPath(new URL("../dist", import.meta.url));

/**
 * Match a credential-shaped value, not the bare protocol prefix. The bundled
 * Stratofold client legitimately contains `sfconn_v1_` and `sf_v1_` constants,
 * so a prefix-only scan would fail every real build.
 */
const patterns = [
  { kind: "connection string", source: /sfconn_v1_[A-Za-z0-9_-]{40,}/g },
  { kind: "access token", source: /sf_v1_[A-Za-z0-9_-]{32,}/g },
];

const binaryExtensions = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".pdf",
  ".zip",
]);

const findings = [];

async function walk(directory) {
  let entries;

  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error("dist/ does not exist; run the build before scanning");
    }
    throw error;
  }

  for (const entry of entries) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      await walk(path);
      continue;
    }

    if (binaryExtensions.has(extname(entry.name).toLowerCase())) {
      continue;
    }

    const text = await readFile(path, "utf8");
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern.source)) {
        findings.push({
          kind: pattern.kind,
          path: relative(distDirectory, path),
          length: match[0].length,
        });
      }
    }
  }
}

await walk(distDirectory);

if (findings.length > 0) {
  console.error("Credential-shaped values found in dist/:");

  for (const finding of findings) {
    console.error(
      `- ${finding.path}: ${finding.kind} (${finding.length} characters)`,
    );
  }

  process.exit(1);
}

console.log("No credential-shaped values found in dist/.");
