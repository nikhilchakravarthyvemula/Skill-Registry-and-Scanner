import type { SkillManifest } from '../types';
import { readFile } from '../utils/file';

const FRONT_MATTER_REGEX = /^---\n([\s\S]*?)\n---/;

export async function parseSkillManifest(content: string): Promise<SkillManifest | null> {
  const frontMatterMatch = content.match(FRONT_MATTER_REGEX);
  
  if (!frontMatterMatch) {
    return null;
  }

  const yamlContent = frontMatterMatch[1];
  if (!yamlContent) return null;

  const manifest: Partial<SkillManifest> = {};

  const lines = yamlContent.split('\n');
  let currentKey: string | null = null;
  let currentArray: string[] = [];
  let indentLevel = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    
    if (line.trim() === '' || line.trim().startsWith('#')) {
      continue;
    }

    const keyMatch = line.match(/^(\w+):\s*(.*)$/);
    
    if (keyMatch) {
      if (currentKey && currentArray.length > 0) {
        if (currentKey === 'agents') {
          manifest.agents = currentArray;
        } else if (currentKey === 'tags') {
          manifest.tags = currentArray;
        }
      }
      
      const matchedKey = keyMatch[1];
      currentKey = matchedKey ?? null;
      const value = (keyMatch[2] ?? '').trim();
      
      if (value) {
        if (currentKey === 'agents' || currentKey === 'tags') {
          currentArray = parseArray(value);
          if (currentKey === 'agents') manifest.agents = currentArray;
          else if (currentKey === 'tags') manifest.tags = currentArray;
        } else if (matchedKey) {
          (manifest as Record<string, string | undefined>)[matchedKey] = value;
        }
        currentKey = null;
        currentArray = [];
      } else if (matchedKey) {
        currentArray = [];
        indentLevel = line.indexOf(matchedKey) + matchedKey.length + 1;
      }
    } else if (line.trim().startsWith('-')) {
      const item = line.trim().substring(1).trim();
      if (item) {
        currentArray.push(item);
      }
    }
  }

  if (currentKey && currentArray.length > 0) {
    if (currentKey === 'agents') {
      manifest.agents = currentArray;
    } else if (currentKey === 'tags') {
      manifest.tags = currentArray;
    }
  }

  if (!manifest.name || !manifest.description) {
    return null;
  }

  return {
    name: manifest.name,
    description: manifest.description || '',
    version: manifest.version || '1.0.0',
    author: manifest.author || 'anonymous',
    agents: manifest.agents || [],
    tags: manifest.tags || [],
    repository: manifest.repository || '',
    homepage: manifest.homepage,
    license: manifest.license,
  } as SkillManifest;
}

function parseArray(value: string): string[] {
  if (!value) return [];
  
  if (value.startsWith('[')) {
    try {
      return JSON.parse(value);
    } catch {
      return value.replace(/[\[\]']/g, '').split(',').map(s => s.trim()).filter(Boolean);
    }
  }
  return value.split(',').map(s => s.trim()).filter(Boolean);
}

export async function readSkillManifest(dirPath: string): Promise<SkillManifest | null> {
  const possibleNames = ['SKILL.md', 'skill.yaml', 'skill.yml', 'skill.json'];
  
  for (const name of possibleNames) {
    const filePath = `${dirPath}/${name}`;
    const content = await readFile(filePath);
    if (content) {
      const manifest = await parseSkillManifest(content);
      if (manifest) {
        return manifest;
      }
    }
  }

  return null;
}

export function validateManifest(manifest: SkillManifest): string[] {
  const errors: string[] = [];

  if (!manifest.name || manifest.name.length === 0) {
    errors.push('name is required');
  }

  if (!manifest.description || manifest.description.length === 0) {
    errors.push('description is required');
  }

  if (!manifest.version) {
    errors.push('version is required');
  }

  if (!manifest.agents || manifest.agents.length === 0) {
    errors.push('agents array is required');
  }

  return errors;
}
