import { createHash, randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { join, resolve, sep } from "node:path";
import { NotFoundError, PolicyError } from "./errors.js";
import type { VaultFile } from "./types.js";

export const ALLOWED_FILE_PATTERN =
  /^(IDENTITY\.md|VOICE\.md|FACTS\.md|DECISIONS\.md|playbooks\/[a-zA-Z0-9._-]+\.skill\.md)$/;

export const SPACE_SLUG_PATTERN = /^[a-z0-9][a-z0-9/_-]{0,63}$/;

export function validateSpaceSlug(slug: string): string {
  const normalized = slug.trim().toLowerCase();
  if (
    !SPACE_SLUG_PATTERN.test(normalized) ||
    normalized.includes("..") ||
    normalized.endsWith("/")
  ) {
    throw new PolicyError(
      "invalid_space_slug",
      `Invalid space slug "${slug}". Use lowercase letters, numbers, '-', '_', or '/' (e.g. "personal", "client/acme").`,
      400
    );
  }
  return normalized;
}

export function validateVaultFilePath(relPath: string): string {
  const normalized = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!ALLOWED_FILE_PATTERN.test(normalized)) {
    throw new PolicyError(
      "path_not_allowed",
      `Path "${relPath}" is not in the L4 vault allowlist (IDENTITY.md, VOICE.md, FACTS.md, DECISIONS.md, playbooks/*.skill.md).`,
      403
    );
  }
  return normalized;
}

export function hashContent(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex").slice(0, 12);
}

const DEFAULT_TEMPLATES: Record<string, (slug: string) => string> = {
  "IDENTITY.md": (slug) =>
    `# Identity (${slug})\n\n- Owner: [Your Name]\n- Role: [Your Role / Context]\n- Primary Projects: [Key Projects]\n`,
  "VOICE.md": () =>
    `# Voice & Style\n\n- Be direct, concise, and concrete.\n- Prefer deterministic code over guesswork.\n`,
  "FACTS.md": () =>
    `# Verified Facts (Owner-Approved Only)\n\n<!-- Agents cannot edit this file directly. Proposals go to the Review Queue. -->\n`,
  "DECISIONS.md": () =>
    `# Decisions Log (Append-Only)\n\n<!-- Append dated entries only. Full-file overwrites are rejected by L4 policy. -->\n`
};

export class VaultManager {
  public readonly vaultDir: string;

  constructor(vaultDir: string) {
    this.vaultDir = resolve(vaultDir);
    mkdirSync(this.vaultDir, { recursive: true });
    mkdirSync(join(this.vaultDir, "spaces"), { recursive: true });
  }

  public getSpaceDir(spaceSlug: string): string {
    const safeSlug = validateSpaceSlug(spaceSlug);
    const spaceDir = resolve(this.vaultDir, "spaces", ...safeSlug.split("/"));
    const spacesRoot = resolve(this.vaultDir, "spaces");
    if (!spaceDir.startsWith(spacesRoot + sep)) {
      throw new PolicyError("path_traversal", "Space directory escapes vault root.", 403);
    }
    return spaceDir;
  }

  public initSpaceFiles(spaceSlug: string): void {
    const spaceDir = this.getSpaceDir(spaceSlug);
    mkdirSync(spaceDir, { recursive: true });
    mkdirSync(join(spaceDir, "playbooks"), { recursive: true });

    for (const [fileName, templateFn] of Object.entries(DEFAULT_TEMPLATES)) {
      const fullPath = join(spaceDir, fileName);
      if (!existsSync(fullPath)) {
        writeFileSync(fullPath, templateFn(spaceSlug), "utf8");
      }
    }
  }

  public resolveFilePath(spaceSlug: string, relPath: string): string {
    const safeRel = validateVaultFilePath(relPath);
    const spaceDir = this.getSpaceDir(spaceSlug);
    const fullPath = resolve(spaceDir, ...safeRel.split("/"));
    if (!fullPath.startsWith(spaceDir + sep)) {
      throw new PolicyError("path_traversal", "File path escapes space directory.", 403);
    }
    return fullPath;
  }

  public readFile(spaceSlug: string, relPath: string): VaultFile {
    const safeRel = validateVaultFilePath(relPath);
    const fullPath = this.resolveFilePath(spaceSlug, safeRel);
    if (!existsSync(fullPath)) {
      throw new NotFoundError(`File "${safeRel}" not found in space "${spaceSlug}".`);
    }
    const content = readFileSync(fullPath, "utf8").replace(/\r\n/g, "\n");
    return {
      path: safeRel,
      content,
      version: hashContent(content)
    };
  }

  public readFileIfExists(spaceSlug: string, relPath: string): VaultFile | null {
    const safeRel = validateVaultFilePath(relPath);
    const fullPath = this.resolveFilePath(spaceSlug, safeRel);
    if (!existsSync(fullPath)) {
      return null;
    }
    const content = readFileSync(fullPath, "utf8").replace(/\r\n/g, "\n");
    return {
      path: safeRel,
      content,
      version: hashContent(content)
    };
  }

  public writeFileRaw(spaceSlug: string, relPath: string, content: string): VaultFile {
    const safeRel = validateVaultFilePath(relPath);
    const fullPath = this.resolveFilePath(spaceSlug, safeRel);
    const normalized = content.replace(/\r\n/g, "\n");
    const parentDir = resolve(fullPath, "..");
    mkdirSync(parentDir, { recursive: true });

    // Atomic write: write to sibling temp file, then rename into place
    const tmpPath = `${fullPath}.tmp-${process.pid}-${randomBytes(6).toString("hex")}`;
    try {
      writeFileSync(tmpPath, normalized, "utf8");
      renameSync(tmpPath, fullPath);
    } catch (err) {
      rmSync(tmpPath, { force: true });
      throw err;
    }

    return {
      path: safeRel,
      content: normalized,
      version: hashContent(normalized)
    };
  }

  public listFiles(spaceSlug: string): VaultFile[] {
    const spaceDir = this.getSpaceDir(spaceSlug);
    if (!existsSync(spaceDir)) {
      return [];
    }

    const result: VaultFile[] = [];
    const coreFiles = ["IDENTITY.md", "VOICE.md", "FACTS.md", "DECISIONS.md"];
    for (const fileName of coreFiles) {
      const file = this.readFileIfExists(spaceSlug, fileName);
      if (file) {
        result.push(file);
      }
    }

    const playbooksDir = join(spaceDir, "playbooks");
    if (existsSync(playbooksDir)) {
      const entries = readdirSync(playbooksDir).sort();
      for (const entry of entries) {
        if (entry.endsWith(".skill.md")) {
          const rel = `playbooks/${entry}`;
          if (ALLOWED_FILE_PATTERN.test(rel)) {
            const file = this.readFileIfExists(spaceSlug, rel);
            if (file) {
              result.push(file);
            }
          }
        }
      }
    }

    return result;
  }
}
