import { spawnSync } from 'child_process';
import fs from 'fs-extra';
import * as os from 'os';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type { SkillReport } from '../types/index.js';

function binaryName(): string {
  const platformMap: Record<string, Record<string, string>> = {
    darwin: {
      arm64: 'skill-scanner-darwin-arm64',
      x64:   'skill-scanner-darwin-amd64',
    },
    linux: {
      x64: 'skill-scanner-linux-amd64',
    },
  };
  return platformMap[process.platform]?.[process.arch] ?? 'skill-scanner';
}

function getBinaryPath(): string {
  const name = binaryName();

  // ── Running as a pkg bundle ──────────────────────────────────────────────
  // pkg embeds files in a virtual snapshot filesystem. Executables can't be
  // spawned from there, so we extract to a temp file on first run.
  if ((process as Record<string, unknown>).pkg) {
    return extractFromBundle(name);
  }

  // ── Normal resolution (dev / npm install) ────────────────────────────────
  // Use __dirname when available (CJS / pkg), otherwise resolve via import.meta
  const thisDir = typeof __dirname !== 'undefined'
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

  const candidates = [
    path.resolve(thisDir, '..', 'bin'),                        // npm package: cli/bin/
    path.resolve(thisDir, '..', '..', 'scanner', 'bin'),       // monorepo: from cli/dist/
    path.resolve(thisDir, '..', '..', '..', 'scanner', 'bin'), // monorepo: from cli/src/utils/
  ];

  for (const dir of candidates) {
    const specific = path.join(dir, name);
    if (fs.existsSync(specific)) return specific;

    const generic = path.join(dir, 'skill-scanner');
    if (fs.existsSync(generic)) return generic;
  }

  throw new Error(`skill-scanner binary not found for ${process.platform}/${process.arch}`);
}

function extractFromBundle(name: string): string {
  const tmpPath = path.join(os.tmpdir(), `ai-skills-${name}`);

  // In a pkg bundle __dirname points into the snapshot virtual fs
  const bundledBin = path.join(__dirname, '..', 'bin', name);

  if (fs.existsSync(tmpPath)) {
    const bundledStat = fs.statSync(bundledBin);
    const extractedStat = fs.statSync(tmpPath);
    if (bundledStat.size === extractedStat.size) return tmpPath;
  }

  fs.copyFileSync(bundledBin, tmpPath);
  fs.chmodSync(tmpPath, 0o755);
  return tmpPath;
}

export function scanSkill(skillPath: string): SkillReport {
  const binary = getBinaryPath();

  // Ensure executable (no-op inside pkg, needed for npm installs)
  try { fs.chmodSync(binary, 0o755); } catch { /* best-effort */ }

  const result = spawnSync(binary, ['-json', skillPath], { encoding: 'utf8' });

  if (result.error) {
    throw new Error(`skill-scanner failed to run: ${result.error.message}`);
  }

  const stdout = result.stdout?.trim();
  if (!stdout) {
    throw new Error('skill-scanner produced no output');
  }

  try {
    const parsed = JSON.parse(stdout);
    // The binary may return an array (when scanning a directory); unwrap if so
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) throw new Error('skill-scanner returned empty array');
      return parsed[0] as SkillReport;
    }
    return parsed as SkillReport;
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('skill-scanner')) throw e;
    throw new Error(`Failed to parse skill-scanner output: ${stdout.slice(0, 200)}`);
  }
}
