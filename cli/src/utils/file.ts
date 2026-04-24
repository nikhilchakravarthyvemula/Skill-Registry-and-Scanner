import fs from 'fs-extra';
import * as path from 'path';
import os from 'os';

const _homeDir = process.env.AI_SKILLS_TEST
  ? path.join(os.tmpdir(), 'ai-skills-test')
  : os.homedir();

export const HOME_DIR = _homeDir;
export const CACHE_DIR = path.join(HOME_DIR, '.ai-skills-registry');
export const CONFIG_FILE = path.join(CACHE_DIR, 'config.json');
export const SKILLS_DIR = path.join(CACHE_DIR, 'skills');

export async function ensureDir(dirPath: string): Promise<void> {
  await fs.ensureDir(dirPath);
}

export async function readJson<T>(filePath: string): Promise<T | null> {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

export async function writeJson<T>(filePath: string, data: T): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function readFile(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, 'utf-8');
  } catch {
    return null;
  }
}

export async function writeFile(filePath: string, content: string): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content);
}

export async function copyDir(src: string, dest: string): Promise<void> {
  // Remove broken symlinks or stale files at dest before copying a directory there.
  try {
    const stat = await fs.lstat(dest);
    if (!stat.isDirectory()) {
      await fs.remove(dest);
    }
  } catch {
    // dest doesn't exist — nothing to do
  }
  await fs.copy(src, dest, { overwrite: true });
}

export async function removeDir(dirPath: string): Promise<void> {
  try {
    await fs.remove(dirPath);
  } catch {
    // Ignore errors
  }
}

export async function listDirs(dirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name);
  } catch {
    return [];
  }
}

export function getCacheDir(): string {
  return CACHE_DIR;
}

export function getSkillsDir(): string {
  return SKILLS_DIR;
}
