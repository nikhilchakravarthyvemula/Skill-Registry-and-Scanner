import type { Skill, SkillManifest, SkillSource } from '../types';
import { readSkillManifest, validateManifest } from '../utils/manifest';
import { ensureDir, copyDir, getSkillsDir, fileExists, listDirs } from '../utils/file';
import fs from 'fs-extra';
import { execSync } from 'child_process';
import * as path from 'path';
import * as os from 'os';
import { info, success, error, warning } from '../utils/output';
import { scanSkill } from '../utils/scanner';
import { parseInput, getSkillNameFromSource, isLocalPath, isSSHUrl, parseSSHUrl } from '../utils/parser';
import { resolve } from 'path';

const TEMP_DIR = path.join(os.tmpdir(), 'ai-skills-registry');

export interface FetchSkillOptions {
  quiet?: boolean;
}

export async function fetchSkill(source: SkillSource, options?: FetchSkillOptions): Promise<Skill> {
  const quiet = options?.quiet ?? false;
  switch (source.type) {
    case 'github':
    case 'ssh':
      return fetchFromGitHub(source, quiet);
    case 'gitlab':
      return fetchFromGitLab(source, quiet);
    case 'bitbucket':
      return fetchFromBitbucket(source, quiet);
    case 'local':
      return fetchFromLocal(source);
    case 'npm':
      return fetchFromNpm(source, quiet);
    case 'registry':
      return fetchFromRegistry(source, quiet);
    default:
      throw new Error(`Unknown source type: ${source.type}`);
  }
}

async function cloneAndExtract(source: SkillSource, quiet = false): Promise<Skill> {
  const skillName = getSkillNameFromSource(source);
  const clonePath = path.join(TEMP_DIR, skillName);

  const { removeDir } = await import('../utils/file');
  await removeDir(clonePath);
  await ensureDir(TEMP_DIR);

  try {
    if (!quiet) info(`Cloning ${source.url}...`);

    execSync(`git clone --depth 1 "${source.url}" "${clonePath}"`, {
      stdio: 'pipe',
    });

    // If an explicit path is provided, try it first
    if (source.path) {
      const fullPath = path.join(clonePath, source.path);
      const manifest = await readSkillManifest(fullPath);

      if (manifest) {
        return { manifest, source, localPath: fullPath };
      }

      // Explicit path failed — extract the skill name and search the repo
      const pathParts = source.path.split('/');
      const searchName = pathParts[pathParts.length - 1];
      if (searchName) {
        const found = findSkillByName(clonePath, searchName);
        if (found) {
          const foundManifest = await readSkillManifest(found);
          if (foundManifest) {
            return { manifest: foundManifest, source, localPath: found };
          }
        }
      }

      throw new Error(`Skill "${searchName || source.path}" not found in repository`);
    }

    // Check root for SKILL.md first
    const manifest = await readSkillManifest(clonePath);

    if (manifest) {
      return { manifest, source, localPath: clonePath };
    }

    // Recursive search for any SKILL.md in the repo (matching scan command behavior)
    const found = findAllSkillDirs(clonePath);
    if (found.length > 0) {
      const firstFound = found[0]!;
      const foundManifest = await readSkillManifest(firstFound);
      if (foundManifest) {
        return { manifest: foundManifest, source, localPath: firstFound };
      }
    }

    throw new Error('No SKILL.md found in the repository');
  } catch (err) {
    throw new Error(`Failed to fetch: ${err}`);
  }
}

/**
 * Recursively search for a skill directory by name (matching scan command behavior).
 * Skips .git but enters other dot-dirs (e.g. .cursor) to find skills.
 */
function findSkillByName(root: string, name: string, depth = 0): string | null {
  if (depth > 4) return null;
  let entries: string[];
  try {
    entries = fs.readdirSync(root).filter((e: string) => e !== '.git');
  } catch {
    return null;
  }
  for (const entry of entries) {
    const full = path.join(root, entry);
    try {
      if (!fs.statSync(full).isDirectory()) continue;
    } catch {
      continue;
    }
    if (entry === name && fs.existsSync(path.join(full, 'SKILL.md'))) return full;
    const found = findSkillByName(full, name, depth + 1);
    if (found) return found;
  }
  return null;
}

/**
 * Recursively find all directories containing SKILL.md.
 * Skips .git but enters other dot-dirs (e.g. .cursor) to find skills.
 */
function findAllSkillDirs(root: string, depth = 0): string[] {
  if (depth > 4) return [];
  let entries: string[];
  try {
    entries = fs.readdirSync(root).filter((e: string) => e !== '.git');
  } catch {
    return [];
  }
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(root, entry);
    try {
      if (!fs.statSync(full).isDirectory()) continue;
    } catch {
      continue;
    }
    if (fs.existsSync(path.join(full, 'SKILL.md'))) {
      results.push(full);
    } else {
      results.push(...findAllSkillDirs(full, depth + 1));
    }
  }
  return results;
}

async function fetchFromGitHub(source: SkillSource, quiet = false): Promise<Skill> {
  return cloneAndExtract(source, quiet);
}

async function fetchFromGitLab(source: SkillSource, quiet = false): Promise<Skill> {
  return cloneAndExtract(source, quiet);
}

async function fetchFromBitbucket(source: SkillSource, quiet = false): Promise<Skill> {
  return cloneAndExtract(source, quiet);
}

async function fetchFromLocal(source: SkillSource): Promise<Skill> {
  const localPath = source.url;
  const manifest = await readSkillManifest(localPath);
  
  if (!manifest) {
    throw new Error('No SKILL.md found in local directory');
  }

  return {
    manifest,
    source,
    localPath,
  };
}

async function fetchFromNpm(source: SkillSource, quiet = false): Promise<Skill> {
  await ensureDir(TEMP_DIR);
  
  const pkgName = source.url;
  const installPath = path.join(TEMP_DIR, 'npm', pkgName.replace('/', '-'));
  
  try {
    if (!quiet) info(`Installing npm package ${pkgName}...`);
    
    execSync(`npm pack ${pkgName} --pack-destination "${TEMP_DIR}/npm"`, {
      stdio: 'pipe',
    });
    
    const { promisify } = await import('util');
    const { exec } = await import('child_process');
    const execAsync = promisify(exec);
    
    const tarball = fs.readdirSync(TEMP_DIR + '/npm')
      .find((f: string) => f.endsWith('.tgz'));
    
    if (!tarball) {
      throw new Error('Failed to download npm package');
    }
    
    const extractPath = path.join(TEMP_DIR, 'npm', 'extracted');
    await execAsync(`mkdir -p "${extractPath}" && tar -xzf "${TEMP_DIR}/npm/${tarball}" -C "${extractPath}"`);
    
    const packageDir = path.join(extractPath, 'package');
    const manifest = await readSkillManifest(packageDir);
    
    if (!manifest) {
      throw new Error('No SKILL.md found in npm package');
    }

    return {
      manifest,
      source,
      localPath: packageDir,
    };
  } catch (err) {
    throw new Error(`Failed to fetch from npm: ${err}`);
  }
}

async function fetchFromRegistry(source: SkillSource, quiet = false): Promise<Skill> {
  const { getSkillFromRegistry } = await import('../registry');
  const manifest = await getSkillFromRegistry(source.url);
  
  if (!manifest) {
    throw new Error(`Skill not found in registry: ${source.url}`);
  }

  // Registry skills use GitHub URLs - fetch from GitHub
  const repoUrl = manifest.repository;
  if (!repoUrl?.includes('github.com')) {
    throw new Error(`Registry skill has no GitHub repository: ${manifest.name}`);
  }

  const match = repoUrl.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)(?:\/tree\/[^/]+\/(.+))?/);
  const cloneUrl = match ? `https://github.com/${match[1]}` : repoUrl.replace(/\/tree\/[^/]+\/.*$/, '');
  const repoPath = match?.[2];

  const ghSource: SkillSource = {
    type: 'github',
    url: cloneUrl,
    path: repoPath || undefined,
  };

  return cloneAndExtract(ghSource, quiet);
}

async function runSecurityScan(skillPath: string, skillName: string): Promise<void> {
  let report;
  try {
    report = scanSkill(skillPath);
  } catch (err) {
    warning(`Security scan skipped for "${skillName}": ${err}`);
    return;
  }

  const score = report.risk_score.toFixed(2);

  if (report.action === 'BLOCK') {
    const trigger = report.instant_block_trigger
      ? `\n  Trigger: ${report.instant_block_trigger}`
      : '';
    const issueLines = Object.entries(report.issues)
      .flatMap(([dim, items]) => items.map(i => `  [${dim}] ${i}`))
      .join('\n');
    throw new Error(
      `Skill "${skillName}" blocked by security scan (score ${score}/10, level: ${report.risk_level})${trigger}` +
      (issueLines ? `\n${issueLines}` : '')
    );
  }

  if (report.action === 'WARN') {
    warning(`Security scan: "${skillName}" scored ${score}/10 (${report.risk_level})`);
    for (const [dim, items] of Object.entries(report.issues)) {
      for (const item of items) {
        warning(`  [${dim}] ${item}`);
      }
    }
  }
}

export async function installSkill(skill: Skill, targets: string[], useGlobal: boolean = false): Promise<void> {
  if (!skill.localPath) {
    throw new Error('Skill has no local path to install');
  }

  // Security scan before touching any agent folders
  await runSecurityScan(skill.localPath, skill.manifest.name);

  const skillsDir = getSkillsDir();
  await ensureDir(skillsDir);

  const targetDir = path.join(skillsDir, skill.manifest.name);
  await copyDir(skill.localPath, targetDir);

  success(`Installed skill "${skill.manifest.name}" to local cache`);

  for (const target of targets) {
    await installToAgent(skill, target, useGlobal);
  }
}

export async function installToAgent(skill: Skill, agentName: string, useGlobal: boolean = false): Promise<void> {
  const { getAgentSkillFolder } = await import('../config');
  const { ensureDir, copyDir } = await import('../utils/file');
  
  const agentFolder = getAgentSkillFolder(agentName, useGlobal);
  
  if (!agentFolder) {
    warning(`Unknown agent: ${agentName}`);
    return;
  }

  await ensureDir(agentFolder);
  
  const targetPath = path.join(agentFolder, skill.manifest.name);
  await copyDir(skill.localPath!, targetPath);
  
  success(`Synced skill to ${agentName}`);
}

export async function listInstalledSkills(): Promise<Skill[]> {
  const skillsDir = getSkillsDir();
  const { listDirs } = await import('../utils/file');
  const { readSkillManifest } = await import('../utils/manifest');
  
  const dirs = await listDirs(skillsDir);
  const skills: Skill[] = [];
  
  for (const dir of dirs) {
    const manifest = await readSkillManifest(path.join(skillsDir, dir));
    if (manifest) {
      skills.push({
        manifest,
        source: { type: 'local', url: path.join(skillsDir, dir) },
        localPath: path.join(skillsDir, dir),
      });
    }
  }
  
  return skills;
}

export interface RemoveSkillOptions {
  /** Agents to remove from. If empty/undefined, remove from all agents. */
  agents?: string[];
  /** If true, keep skill in local cache and only remove from agents. Default: false. */
  keepCache?: boolean;
}

export async function removeSkill(name: string, options?: RemoveSkillOptions): Promise<void> {
  const { removeDir } = await import('../utils/file');
  const { getAllAgents, getAgentSkillFolder } = await import('../config');

  const agentsToRemove = options?.agents && options.agents.length > 0
    ? options.agents
    : getAllAgents().map((a) => a.name);
  const fromCache = options?.keepCache !== true;

  if (fromCache) {
    const skillsDir = getSkillsDir();
    const skillPath = path.join(skillsDir, name);
    await removeDir(skillPath);
  }

  for (const agentName of agentsToRemove) {
    const agentFolder = getAgentSkillFolder(agentName);
    if (agentFolder) {
      const agentSkillPath = path.join(agentFolder, name);
      await removeDir(agentSkillPath);
    }
  }

  const agentPart = agentsToRemove.length === getAllAgents().length ? 'all agents' : `${agentsToRemove.length} agent(s)`;
  const cachePart = fromCache ? 'local cache and ' : '';
  success(`Removed skill "${name}" from ${cachePart}${agentPart}`);
}

export function validateSkill(manifest: SkillManifest): { valid: boolean; errors: string[] } {
  const errors = validateManifest(manifest);
  return {
    valid: errors.length === 0,
    errors,
  };
}

export function resolveSkillInput(input: string): SkillSource {
  if (isLocalPath(input)) {
    const resolvedPath = resolve(input);
    return { type: 'local', url: resolvedPath };
  }

  if (isSSHUrl(input)) {
    return parseSSHUrl(input);
  }

  const parsed = parseInput(input);
  if (parsed) {
    return parsed;
  }

  return { type: 'registry', url: input };
}
