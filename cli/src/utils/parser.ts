import { isAbsolute } from 'path';
import type { SkillSource } from '../types';

/** Map common shorthand to canonical source (e.g., for renamed/moved repos) */
export const SOURCE_ALIASES: Record<string, string> = {
  'coinbase/agentWallet': 'coinbase/agentic-wallet-skills',
};

export const GITHUB_SHORTHAND_REGEX = /^([a-zA-Z0-9-_]+)\/([a-zA-Z0-9-_]+)$/;
export const GITHUB_URL_REGEX = /^https?:\/\/github\.com\/([a-zA-Z0-9-_]+)\/([a-zA-Z0-9-_]+)(\/tree\/[^\/]+\/(.+))?$/;
export const NPM_PACKAGE_REGEX = /^(@[a-zA-Z0-9-]+\/)?[a-zA-Z0-9-]+$/;
/** SSH URL: git@host:path - path must have at least owner/repo (one slash). Supports GitLab subgroups. */
export const SSH_GIT_REGEX = /^git@[^:]+:[^/]+\/.+(\.git)?$/;
export const BITBUCKET_URL_REGEX = /^https?:\/\/bitbucket\.org\/([a-zA-Z0-9-_]+)\/([a-zA-Z0-9-_.]+)(\/src\/[^\/]+\/(.+))?$/;
/** GitLab: supports subgroups (group/subgroup/repo) and tree paths */
export const GITLAB_URL_REGEX = /^https?:\/\/gitlab\.com\/(.+?)(?:\/-\/tree\/[^/]+(?:\/(.+))?)?\/?$/;

export interface ParsedInput {
  type: 'github' | 'npm' | 'local' | 'registry' | 'ssh' | 'bitbucket' | 'gitlab';
  url: string;
  path?: string;
  token?: string;
}

export function parseInput(input: string, options?: { token?: string }): SkillSource | null {
  // Resolve source aliases (e.g., renamed/moved repos)
  const resolvedInput = SOURCE_ALIASES[input] ?? input;

  // owner/repo@skill-name → GitHub with path: skills/skill-name
  const atSkillMatch = resolvedInput.match(/^([^/]+)\/([^/@]+)@(.+)$/);
  if (atSkillMatch && !resolvedInput.includes(':') && !resolvedInput.startsWith('.') && !resolvedInput.startsWith('/')) {
    const [, owner, repo, skillName] = atSkillMatch;
    return {
      type: 'github',
      url: `https://github.com/${owner}/${repo}`,
      path: `skills/${skillName}`,
    };
  }

  // owner/repo/subpath → GitHub with path
  const shorthandWithPathMatch = resolvedInput.match(/^([^/]+)\/([^/]+)\/(.+)$/);
  if (shorthandWithPathMatch && !resolvedInput.includes(':') && !resolvedInput.startsWith('.') && !resolvedInput.startsWith('/')) {
    const [, owner, repo, subpath] = shorthandWithPathMatch;
    return {
      type: 'github',
      url: `https://github.com/${owner}/${repo}`,
      path: subpath ?? undefined,
    };
  }

  if (isGitHubShorthand(resolvedInput)) {
    return {
      type: 'github',
      url: `https://github.com/${resolvedInput}`,
    };
  }

  if (isSSHUrl(resolvedInput)) {
    return {
      type: 'ssh',
      url: resolvedInput,
    };
  }

  if (isGitHubUrl(resolvedInput)) {
    return parseGitHubUrl(resolvedInput);
  }

  if (isBitbucketUrl(resolvedInput)) {
    return parseBitbucketUrl(resolvedInput);
  }

  if (isGitLabUrl(resolvedInput)) {
    return parseGitLabUrl(resolvedInput);
  }

  // @scope/package (e.g. @types/node) = npm - check first
  // @owner/repo = registry (GitHub shorthand)
  if (resolvedInput.startsWith('@')) {
    if (isNpmPackage(resolvedInput)) {
      return { type: 'npm', url: resolvedInput };
    }
    const withoutAt = resolvedInput.slice(1);
    if (GITHUB_SHORTHAND_REGEX.test(withoutAt)) {
      return { type: 'registry', url: withoutAt };
    }
  }

  // Any HTTP(S) URL (self-hosted GitHub, Gitea, internal git servers, etc.)
  // is a generic git clone target, not a registry lookup.
  // This covers embedded-credential URLs like https://user:token@host/org/repo.git
  if (resolvedInput.startsWith('https://') || resolvedInput.startsWith('http://')) {
    return {
      type: 'github',
      url: resolvedInput,
      ...(options?.token ? { token: options.token } : {}),
    };
  }

  // Everything else is treated as a registry name
  return {
    type: 'registry',
    url: resolvedInput,
  };
}

export function isGitHubShorthand(input: string): boolean {
  return GITHUB_SHORTHAND_REGEX.test(input);
}

export function isGitHubUrl(input: string): boolean {
  return GITHUB_URL_REGEX.test(input);
}

export function isNpmPackage(input: string): boolean {
  return NPM_PACKAGE_REGEX.test(input);
}

export function isSSHUrl(input: string): boolean {
  return SSH_GIT_REGEX.test(input);
}

export function isBitbucketUrl(input: string): boolean {
  return BITBUCKET_URL_REGEX.test(input);
}

export function isGitLabUrl(input: string): boolean {
  return GITLAB_URL_REGEX.test(input);
}

export function parseGitHubUrl(url: string): SkillSource {
  const match = url.match(GITHUB_URL_REGEX);
  if (!match) {
    return { type: 'github', url };
  }

  const owner = match[1];
  const repo = match[2];
  const pathPart = match[4];
  return {
    type: 'github',
    url: `https://github.com/${owner ?? ''}/${repo ?? ''}`,
    path: pathPart ?? undefined,
  };
}

export function parseBitbucketUrl(url: string): SkillSource {
  const match = url.match(BITBUCKET_URL_REGEX);
  if (!match) {
    return { type: 'bitbucket', url };
  }

  const owner = match[1];
  const repo = match[2];
  const pathPart = match[4];
  return {
    type: 'bitbucket',
    url: `https://bitbucket.org/${owner ?? ''}/${repo ?? ''}`,
    path: pathPart ?? undefined,
  };
}

export function parseGitLabUrl(url: string): SkillSource {
  const match = url.match(GITLAB_URL_REGEX);
  if (!match) {
    return { type: 'gitlab', url };
  }

  const repoPath = (match[1] ?? '').replace(/\.git$/, '');
  const pathPart = match[2];
  return {
    type: 'gitlab',
    url: `https://gitlab.com/${repoPath}`,
    path: pathPart ?? undefined,
  };
}

export function parseSSHUrl(url: string): SkillSource {
  const match = url.match(/^git@([^:]+):([a-zA-Z0-9-_]+)\/([a-zA-Z0-9-_.]+)(\.git)?$/);
  if (!match) {
    return { type: 'ssh', url };
  }

  const host = match[1];
  const owner = match[2];
  const repo = match[3];
  const fullRepo = `${owner ?? ''}/${repo ?? ''}`.replace(/\.git$/, '');
  
  if (host === 'github.com') {
    return {
      type: 'ssh',
      url: `git@github.com:${fullRepo}.git`,
    };
  } else if (host === 'gitlab.com') {
    return {
      type: 'ssh',
      url: `git@gitlab.com:${fullRepo}.git`,
    };
  } else if (host === 'bitbucket.org') {
    return {
      type: 'ssh',
      url: `git@bitbucket.org:${fullRepo}.git`,
    };
  }

  return { type: 'ssh', url };
}

export function getSkillNameFromSource(source: SkillSource): string {
  if (source.type === 'github' || source.type === 'ssh') {
    const urlToParse = source.url.replace('.git', '');
    const parts = urlToParse.replace(/^(https?:\/\/github\.com\/|git@github\.com:)/, '').split('/');
    if (source.path) {
      const pathParts = source.path.split('/');
      return pathParts[pathParts.length - 1] ?? parts[1] ?? source.url;
    }
    return parts[1] ?? source.url;
  }

  if (source.type === 'gitlab') {
    const repoPath = source.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\.git$/, '');
    const parts = repoPath.split('/');
    if (source.path) {
      const pathParts = source.path.split('/');
      return pathParts[pathParts.length - 1] ?? parts[parts.length - 1] ?? source.url;
    }
    return parts[parts.length - 1] ?? source.url;
  }

  if (source.type === 'bitbucket') {
    const parts = source.url.replace('https://bitbucket.org/', '').split('/');
    if (source.path) {
      const pathParts = source.path.split('/');
      return pathParts[pathParts.length - 1] ?? parts[1] ?? source.url;
    }
    return parts[1] ?? source.url;
  }

  if (source.type === 'npm') {
    return source.url.replace('@', '').replace('/', '-');
  }

  return source.url;
}

export function normalizeSkillName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
}

export function isLocalPath(input: string): boolean {
  return (
    isAbsolute(input) ||
    input.startsWith('./') ||
    input.startsWith('../') ||
    input === '.' ||
    input === '..' ||
    // Windows absolute paths (e.g., C:\, D:\)
    /^[a-zA-Z]:[/\\]/.test(input)
  );
}

/**
 * Extract owner/repo from a source for lockfile tracking and telemetry.
 * Supports GitHub, GitLab (including subgroups), Bitbucket, and SSH URLs.
 * Returns null for local paths, npm, registry, or unparseable sources.
 */
export function getOwnerRepo(source: SkillSource): string | null {
  if (source.type === 'local' || source.type === 'npm' || source.type === 'registry') {
    return null;
  }

  // SSH URLs: git@host:owner/repo or git@host:group/subgroup/repo
  const sshMatch = source.url.match(/^git@[^:]+:(.+)$/);
  if (sshMatch) {
    const path = sshMatch[1]!.replace(/\.git$/, '');
    return path.includes('/') ? path : null;
  }

  // HTTP(S) URLs
  if (!source.url.startsWith('http://') && !source.url.startsWith('https://')) {
    return null;
  }

  try {
    const url = new URL(source.url);
    let path = url.pathname.slice(1).replace(/\.git$/, '');
    if (path.includes('/')) {
      return path;
    }
  } catch {
    // Invalid URL
  }
  return null;
}

/**
 * Split owner/repo string into { owner, repo }.
 * For GitLab subgroups, owner is the full path prefix and repo is the last segment.
 */
export function parseOwnerRepo(ownerRepo: string): { owner: string; repo: string } | null {
  const match = ownerRepo.match(/^([^/]+)\/([^/]+)$/);
  if (match) {
    return { owner: match[1]!, repo: match[2]! };
  }
  // GitLab subgroups: group/subgroup/repo
  const lastSlash = ownerRepo.lastIndexOf('/');
  if (lastSlash > 0) {
    return {
      owner: ownerRepo.slice(0, lastSlash),
      repo: ownerRepo.slice(lastSlash + 1),
    };
  }
  return null;
}
