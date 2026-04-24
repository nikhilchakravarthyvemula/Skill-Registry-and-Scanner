import type { SkillManifest } from '@/types/skill';

export interface RepoInfo {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  provider: 'github' | 'gitlab' | 'bitbucket';
}

/**
 * Parse repository URL into RepoInfo.
 */
export function parseRepoUrl(repository: string): RepoInfo | null {
  let repo = repository?.trim();
  if (!repo) return null;

  if (!repo.startsWith('http')) {
    repo = `https://github.com/${repo}`;
  }

  const ghMatch = repo.match(
    /github\.com\/([^/]+)\/([^/]+)(?:\/tree\/([^/]+)(?:\/(.+))?)?/i
  );
  if (ghMatch) {
    const [, owner, repoName, branch = 'main', path = ''] = ghMatch;
    return { owner: owner!, repo: repoName!, branch, path: path || '', provider: 'github' };
  }

  const glMatch = repo.match(
    /gitlab\.com\/([^/]+)\/([^/]+)(?:\/-\/tree\/([^/]+)(?:\/(.+))?)?/i
  );
  if (glMatch) {
    const [, owner, repoName, branch = 'main', path = ''] = glMatch;
    return { owner: owner!, repo: repoName!, branch, path: path || '', provider: 'gitlab' };
  }

  const bbMatch = repo.match(
    /bitbucket\.org\/([^/]+)\/([^/]+)(?:\/src\/([^/]+)(?:\/(.+))?)?/i
  );
  if (bbMatch) {
    const [, owner, repoName, branch = 'main', path = ''] = bbMatch;
    return { owner: owner!, repo: repoName!, branch, path: path || '', provider: 'bitbucket' };
  }

  return null;
}

/**
 * Build raw URL for a file from repository URL.
 * @param repository - Full repo URL or owner/repo
 * @param filePath - Full path from repo root (e.g. 'SKILL.md', 'skills/skill-name/SKILL.md')
 */
export function getRawFileUrl(repository: string, filePath: string): string | null {
  const info = parseRepoUrl(repository);
  if (!info) return null;

  const fullPath = info.path && !filePath.startsWith(info.path)
    ? `${info.path}/${filePath}`
    : filePath;

  if (info.provider === 'github') {
    return `https://raw.githubusercontent.com/${info.owner}/${info.repo}/${info.branch}/${fullPath}`;
  }
  if (info.provider === 'gitlab') {
    return `https://gitlab.com/${info.owner}/${info.repo}/-/raw/${info.branch}/${fullPath}`;
  }
  if (info.provider === 'bitbucket') {
    return `https://bitbucket.org/${info.owner}/${info.repo}/raw/${info.branch}/${fullPath}`;
  }
  return null;
}

/**
 * Build raw URL for SKILL.md from repository URL.
 */
export function getSkillContentUrl(skill: SkillManifest): string | null {
  const basePath = parseRepoUrl(skill.repository ?? '')?.path;
  const skillPath = basePath ? `${basePath}/SKILL.md` : 'SKILL.md';
  return getRawFileUrl(skill.repository ?? '', skillPath);
}
