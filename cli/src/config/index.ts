import type { AgentConfig, Config, SkillSource } from '../types';
import { ensureDir, readJson, writeJson, CACHE_DIR, CONFIG_FILE, HOME_DIR } from '../utils/file';
import * as path from 'path';
import * as os from 'os';

const DEFAULT_REGISTRY_URL = 'https://skills-registry-frontend.vercel.app/api/registry';

export const DEFAULT_CONFIG: Config = {
  registryUrl: DEFAULT_REGISTRY_URL,
  sources: [],
  targets: [],
  cacheDir: CACHE_DIR,
};

interface AgentDef {
  name: string;
  displayName?: string;
  skillFolder: string;
  globalFolder?: string;
  supported: boolean;
}

const AGENT_DEFINITIONS: AgentDef[] = [
  // Primary Supported Agents
  { name: 'cursor', displayName: 'Cursor', skillFolder: '.cursor/skills', supported: true, globalFolder: '~/.cursor/skills' },
  { name: 'vscode', displayName: 'VS Code', skillFolder: '.vscode/skills', supported: true, globalFolder: '~/.vscode/skills' },
  { name: 'claude-code', displayName: 'Claude Code', skillFolder: '.claude/skills', supported: true, globalFolder: '~/.claude/skills' },
  { name: 'opencode', displayName: 'OpenCode', skillFolder: '.opencode/skills', supported: true, globalFolder: '~/.config/opencode/skills' },
  { name: 'windsurf', displayName: 'Windsurf', skillFolder: '.windsurf/skills', supported: true, globalFolder: '~/.codeium/windsurf/skills' },

  // Additional Supported Agents
  { name: 'github-copilot', displayName: 'GitHub Copilot', skillFolder: '.github/skills', supported: true, globalFolder: '~/.copilot/skills' },
  { name: 'openai-codex', displayName: 'OpenAI Codex', skillFolder: '.agents/skills', supported: true, globalFolder: '~/.agents/skills' },
  { name: 'gemini-cli', displayName: 'Gemini CLI', skillFolder: '.gemini/skills', supported: true, globalFolder: '~/.gemini/skills' },
  { name: 'antigravity', displayName: 'Antigravity', skillFolder: '.agent/skills', supported: true, globalFolder: '~/.gemini/antigravity/skills' },
  { name: 'cline', displayName: 'Cline', skillFolder: '.cline/skills', supported: true, globalFolder: '~/.cline/skills' },
  { name: 'zed', displayName: 'Zed', skillFolder: '.zed/skills', supported: true, globalFolder: '~/.config/zed/skills' },

  // Extended Supported Agents
  { name: 'kilo', displayName: 'Kilo', skillFolder: '.kilo/skills', supported: true, globalFolder: '~/.kilo/skills' },
  { name: 'amp', displayName: 'Amp', skillFolder: '.amp/skills', supported: true, globalFolder: '~/.amp/skills' },
  { name: 'roo', displayName: 'Roo', skillFolder: '.roo/skills', supported: true, globalFolder: '~/.roo/skills' },
  { name: 'goose', displayName: 'Goose', skillFolder: '.goose/skills', supported: true, globalFolder: '~/.goose/skills' },
  { name: 'continue', displayName: 'Continue', skillFolder: '.continue/skills', supported: true, globalFolder: '~/.continue/skills' },
  { name: 'sourcegraph-cody', displayName: 'Sourcegraph Cody', skillFolder: '.cody/skills', supported: true, globalFolder: '~/.cody/skills' },
  { name: 'mux', displayName: 'Mux', skillFolder: '.mux/skills', supported: true, globalFolder: '~/.mux/skills' },

  // Other AI Coding Agents
  { name: 'codebuddy', displayName: 'CodeBuddy', skillFolder: '.codebuddy/skills', supported: false, globalFolder: '~/.codebuddy/skills' },
  { name: 'crush', displayName: 'Crush', skillFolder: '.crush/skills', supported: false, globalFolder: '~/.crush/skills' },
  { name: 'clawdbot', displayName: 'ClawdBot', skillFolder: '.clawdbot/skills', supported: false, globalFolder: '~/.clawdbot/skills' },
  { name: 'droid', displayName: 'Droid', skillFolder: '.droid/skills', supported: false, globalFolder: '~/.droid/skills' },
  { name: 'kiro', displayName: 'Kiro', skillFolder: '.kiro/skills', supported: false, globalFolder: '~/.kiro/skills' },
  { name: 'mcpjam', displayName: 'MCPJam', skillFolder: '.mcpjam/skills', supported: false, globalFolder: '~/.mcpjam/skills' },
  { name: 'openhands', displayName: 'OpenHands', skillFolder: '.openhands/skills', supported: false, globalFolder: '~/.openhands/skills' },
  { name: 'pi', displayName: 'Pi', skillFolder: '.pi/skills', supported: false, globalFolder: '~/.pi/skills' },
  { name: 'qoder', displayName: 'Qoder', skillFolder: '.qoder/skills', supported: false, globalFolder: '~/.qoder/skills' },
  { name: 'qwen-code', displayName: 'Qwen Code', skillFolder: '.qwen/skills', supported: false, globalFolder: '~/.qwen/skills' },
  { name: 'trae', displayName: 'Trae', skillFolder: '.trae/skills', supported: false, globalFolder: '~/.trae/skills' },
  { name: 'trae-cn', displayName: 'Trae CN', skillFolder: '.trae-cn/skills', supported: false, globalFolder: '~/.trae-cn/skills' },
  { name: 'zencoder', displayName: 'Zencoder', skillFolder: '.zencoder/skills', supported: false, globalFolder: '~/.zencoder/skills' },
  { name: 'neovate', displayName: 'Neovate', skillFolder: '.neovate/skills', supported: false, globalFolder: '~/.neovate/skills' },
  { name: 'command-code', displayName: 'Command Code', skillFolder: '.commandcode/skills', supported: false, globalFolder: '~/.commandcode/skills' },
  { name: 'ara', displayName: 'Ara', skillFolder: '.ara/skills', supported: false, globalFolder: '~/.ara/skills' },
  { name: 'aide', displayName: 'Aide', skillFolder: '.aide/skills', supported: false, globalFolder: '~/.aide/skills' },
  { name: 'alex', displayName: 'Alex', skillFolder: '.alex/skills', supported: false, globalFolder: '~/.alex/skills' },
  { name: 'bb', displayName: 'BB', skillFolder: '.bb/skills', supported: false, globalFolder: '~/.bb/skills' },
  { name: 'codestory', displayName: 'CodeStory', skillFolder: '.codestory/skills', supported: false, globalFolder: '~/.codestory/skills' },
  { name: 'helix-ai', displayName: 'Helix AI', skillFolder: '.helix/skills', supported: false, globalFolder: '~/.helix/skills' },
  { name: 'meekia', displayName: 'Meekia', skillFolder: '.meekia/skills', supported: false, globalFolder: '~/.meekia/skills' },
  { name: 'pear-ai', displayName: 'Pear AI', skillFolder: '.pearai/skills', supported: false, globalFolder: '~/.pearai/skills' },
  { name: 'adal', displayName: 'Adal', skillFolder: '.adal/skills', supported: false, globalFolder: '~/.adal/skills' },
  { name: 'pochi', displayName: 'Pochi', skillFolder: '.pochi/skills', supported: false, globalFolder: '~/.pochi/skills' },
  { name: 'void-ai', displayName: 'Void AI', skillFolder: '.voidai/skills', supported: false, globalFolder: '~/.voidai/skills' },
  { name: 'iflow-cli', displayName: 'iFlow CLI', skillFolder: '.iflow/skills', supported: false, globalFolder: '~/.iflow/skills' },
  { name: 'kimi-cli', displayName: 'Kimi CLI', skillFolder: '.kimi/skills', supported: false, globalFolder: '~/.kimi/skills' },
  { name: 'replit', displayName: 'Replit', skillFolder: '.agents/skills', supported: false, globalFolder: '~/.agents/skills' },
  { name: 'flow', displayName: 'Flow', skillFolder: '.flow/skills', supported: false, globalFolder: '~/.flow/skills' },
];

export async function loadConfig(): Promise<Config> {
  await ensureDir(CACHE_DIR);

  const config = await readJson<Config>(CONFIG_FILE);
  if (config) {
    return { ...DEFAULT_CONFIG, ...config };
  }

  return DEFAULT_CONFIG;
}

export async function saveConfig(config: Config): Promise<void> {
  await writeJson(CONFIG_FILE, config);
}

export async function updateConfig(updates: Partial<Config>): Promise<Config> {
  const config = await loadConfig();
  const newConfig = { ...config, ...updates };
  await saveConfig(newConfig);
  return newConfig;
}

export function detectAgents(): AgentConfig[] {
  return AGENT_DEFINITIONS.map(def => ({
    name: def.name,
    displayName: def.displayName ?? def.name,
    skillFolder: def.skillFolder,
    globalFolder: def.globalFolder,
    supported: def.supported,
    detected: agentInstalled(def.name),
  }));
}

function agentInstalled(agentName: string): boolean {
  const agentDef = AGENT_DEFINITIONS.find(d => d.name === agentName);
  if (!agentDef) return false;

  const possiblePaths = [
    path.join(HOME_DIR, agentDef.skillFolder.replace(/^\./, '')),
    path.join(HOME_DIR, agentDef.globalFolder?.replace(/^~/, '').replace(/\//g, path.sep) || ''),
  ];

  try {
    const fs = require('fs');
    return possiblePaths.some(p => p && fs.existsSync(p));
  } catch {
    return false;
  }
}

export function getAgentSkillFolder(agentName: string, useGlobal: boolean = false): string {
  const def = AGENT_DEFINITIONS.find(d => d.name === agentName);
  if (!def) return '';

  if (useGlobal && def.globalFolder) {
    return def.globalFolder.replace(/^~/, HOME_DIR);
  }

  return path.join(HOME_DIR, def.skillFolder);
}

export function getAgentProjectFolder(agentName: string): string {
  const def = AGENT_DEFINITIONS.find(d => d.name === agentName);
  if (!def) return '';
  return path.join(HOME_DIR, def.skillFolder);
}

export function getAgentGlobalFolder(agentName: string): string {
  const def = AGENT_DEFINITIONS.find(d => d.name === agentName);
  return def?.globalFolder?.replace(/^~/, HOME_DIR) || '';
}

export function getSupportedAgents(): AgentConfig[] {
  return detectAgents().filter(a => a.supported);
}

export function getAllAgents(): AgentConfig[] {
  return detectAgents();
}

export async function addSource(source: SkillSource): Promise<Config> {
  const config = await loadConfig();
  const exists = config.sources.some(s => s.url === source.url);
  if (!exists) {
    config.sources.push(source);
    await saveConfig(config);
  }
  return config;
}

export async function removeSource(url: string): Promise<Config> {
  const config = await loadConfig();
  config.sources = config.sources.filter(s => s.url !== url);
  await saveConfig(config);
  return config;
}

export async function addTarget(agent: string): Promise<Config> {
  const config = await loadConfig();
  if (!config.targets.includes(agent)) {
    config.targets.push(agent);
    await saveConfig(config);
  }
  return config;
}

export async function removeTarget(agent: string): Promise<Config> {
  const config = await loadConfig();
  config.targets = config.targets.filter(t => t !== agent);
  await saveConfig(config);
  return config;
}
