import { Command } from 'commander';
import fs from 'fs-extra';
import {
  searchRegistry,
  fetchRegistryIndex,
  getRegistryCache,
  saveRegistryCache
} from '../registry';
import {
  loadConfig,
  getSupportedAgents,
  getAllAgents,
  getAgentSkillFolder,
  addSource,
  removeSource,
  addTarget,
  removeTarget
} from '../config';
import {
  fetchSkill,
  installSkill,
  listInstalledSkills,
  removeSkill,
  validateSkill,
  resolveSkillInput
} from '../skills';
import { success, error, info, header, table, colors, warning } from '../utils/output';
import { scanSkill } from '../utils/scanner';
import { ensureDir, getSkillsDir } from '../utils/file';
import * as path from 'path';
import * as os from 'os';
import { readJson, fileExists } from '../utils/file';
import {
  detectSSHKey,
  checkSSHPermissions,
  testSSHConnection,
  extractSSHHost,
} from '../utils/ssh';
import { selectAgents, selectSkills } from '../utils/prompts';
import { note } from '@clack/prompts';
import { createSpinner, log, cancel, setCancelled } from '../utils/clack';

export function createSearchCommand(): Command {
  return new Command('search')
    .description('Search for skills in the registry')
    .argument('<query>', 'Search query')
    .action(async (query: string) => {
      try {
        const config = await loadConfig();

        info(`Searching for "${query}"...`);

        const results = await searchRegistry(query, config.sources.map(s => ({
          name: s.url,
          url: s.url,
          type: s.type as 'github' | 'npm' | 'local',
        })));

        if (results.length === 0) {
          info('No skills found.');
          return;
        }

        header(`Found ${results.length} skill(s):`);

        const rows = results.slice(0, 10).map(skill => [
          colors.bold(skill.name),
          skill.description.slice(0, 50) + (skill.description.length > 50 ? '...' : ''),
          skill.version,
          skill.agents.join(', ') || 'unknown',
        ]);

        table(['Name', 'Description', 'Version', 'Agents'], rows);

        if (results.length > 10) {
          info(`... and ${results.length - 10} more. Use a more specific query.`);
        }
      } catch (err) {
        error(`Search failed: ${err}`);
      }
    });
}

function createInstallCommandInternal(): Command {
  return new Command('install')
    .description('Install a skill from registry, GitHub, npm, SSH, or other git providers')
    .argument('<skill>', 'Skill name, GitHub URL, SSH URL, npm package, or GitLab/Bitbucket URL')
    .option('-t, --targets <agents>', 'Comma-separated list of target agents (cursor, vscode, claude-code, etc.)')
    .option('-a, --all', 'Install to all supported agents (skips interactive selection)')
    .option('-g, --global', 'Install to global folder (~/.agent/skills) instead of project')
    .option('-p, --path <path>', 'Path to skill subdirectory in GitHub/GitLab/Bitbucket repo')
    .option('-s, --skill <name>', 'Skill name (automatically uses skills/<name> as path)')
    .option('--token <token>', 'Authentication token for private repos (or use GIT_TOKEN, GITHUB_TOKEN, GITLAB_TOKEN, BITBUCKET_TOKEN env vars)')
    .option('--ssh', 'Force SSH git URL format (auto-detects SSH keys if available)')
    .option('--npm', 'Treat input as npm package (e.g. @types/node)')
    .option('-l, --list', 'List skills in repo without installing')
    .action(async (skill: string, options: { targets?: string; path?: string; skill?: string; token?: string; ssh?: boolean; all?: boolean; global?: boolean; list?: boolean; npm?: boolean }) => {
      try {
        if (options.list) {
          const resolved = skill.startsWith('npm:') ? skill.slice(5) : skill;
          let sourceObj = resolveSkillInput(resolved);

          // For registry sources, resolve to the GitHub URL via registry lookup
          if (sourceObj.type === 'registry') {
            const { getSkillFromRegistry } = await import('../registry');
            const regManifest = await getSkillFromRegistry(sourceObj.url);
            if (regManifest?.repository?.includes('github.com')) {
              const match = regManifest.repository.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)(?:\/tree\/[^/]+\/(.+))?/);
              const cloneUrl = match ? `https://github.com/${match[1]}` : regManifest.repository.replace(/\/tree\/[^/]+\/.*$/, '');
              sourceObj = { type: 'github', url: cloneUrl, path: match?.[2] };
            }
          }

          if (sourceObj.type !== 'github' && sourceObj.type !== 'ssh' && sourceObj.type !== 'gitlab' && sourceObj.type !== 'bitbucket') {
            error('--list only works with Git repositories');
            return;
          }
          const { execSync } = await import('child_process');
          const tempDir = path.join(os.tmpdir(), 'skills-list-' + Date.now());
          let cloneUrl = sourceObj.url;
          if (sourceObj.type === 'ssh') {
            cloneUrl = sourceObj.url.replace('git@', 'https://').replace(':', '/').replace('.git', '');
          }
          execSync(`git clone --depth 1 "${cloneUrl}" "${tempDir}"`, { stdio: 'pipe' });
          const { removeDir } = await import('../utils/file');
          const { readSkillManifest } = await import('../utils/manifest');

          // Recursively find all dirs with SKILL.md (same as scan command)
          function findAllSkillDirsForList(root: string, depth = 0): string[] {
            if (depth > 4) return [];
            let entries: string[];
            try { entries = fs.readdirSync(root).filter((e: string) => e !== '.git'); }
            catch { return []; }
            const results: string[] = [];
            for (const entry of entries) {
              const full = path.join(root, entry);
              try { if (!fs.statSync(full).isDirectory()) continue; } catch { continue; }
              if (fs.existsSync(path.join(full, 'SKILL.md'))) {
                results.push(full);
              } else {
                results.push(...findAllSkillDirsForList(full, depth + 1));
              }
            }
            return results;
          }

          const skillDirs = findAllSkillDirsForList(tempDir);
          if (skillDirs.length > 0) {
            header(`Skills in ${skill}:`);
            const seen = new Set<string>();
            for (const d of skillDirs) {
              const manifest = await readSkillManifest(d);
              if (manifest && !seen.has(manifest.name.toLowerCase())) {
                seen.add(manifest.name.toLowerCase());
                console.log(`  ${colors.bold(manifest.name)} - ${manifest.description.slice(0, 50)}${manifest.description.length > 50 ? '...' : ''}`);
              }
            }
          } else {
            info('No skills found in repo.');
          }
          await removeDir(tempDir);
          return;
        }

        const config = await loadConfig();

        const token = options.token || process.env.GIT_TOKEN || process.env.GITHUB_TOKEN || process.env.GITLAB_TOKEN || process.env.BITBUCKET_TOKEN;

        // Auto-detect SSH keys for GitHub if available
        const useSSH = options.ssh || await detectSSHKey();

        let resolvedSkill = skill;
        let skillFromAt = options.skill;
        const forceNpm = options.npm || skill.startsWith('npm:');
        if (skill.startsWith('npm:')) {
          resolvedSkill = skill.slice(5);
        } else if (skill.includes('@') && !skill.startsWith('@') && !skill.startsWith('git@')) {
          const atIdx = skill.lastIndexOf('@');
          const repoPart = skill.slice(0, atIdx);
          const skillName = skill.slice(atIdx + 1);
          if (repoPart && skillName && !repoPart.includes('://')) {
            resolvedSkill = repoPart;
            skillFromAt = skillName;
          }
        }

        let source = forceNpm
          ? { type: 'npm' as const, url: resolvedSkill }
          : resolveSkillInput(resolvedSkill);

        // Handle SSH URLs - verify connectivity before proceeding
        if (resolvedSkill.startsWith('git@')) {
          const { parseSSHUrl } = await import('../utils/parser');
          source = parseSSHUrl(resolvedSkill);
          const host = extractSSHHost(source.url);
          if (host) {
            const perm = await checkSSHPermissions();
            if (!perm.ok) warning(`SSH permissions: ${perm.message}`);
            const conn = testSSHConnection(host);
            if (!conn.ok) {
              error(`SSH connectivity failed: ${conn.message}`);
              process.exit(1);
            }
          }
        }

        // Handle token for private repos
        if (token && (source.type === 'github' || source.type === 'gitlab' || source.type === 'bitbucket')) {
          source = { ...source, token };
        }

        // Set path: --skill / owner/repo@skill takes priority, then --path
        const pathSkill = skillFromAt ?? options.skill;
        if (pathSkill && (source.type === 'github' || source.type === 'ssh' || source.type === 'gitlab' || source.type === 'bitbucket')) {
          source = { ...source, path: 'skills/' + pathSkill };
        } else if (options.path && (source.type === 'github' || source.type === 'ssh' || source.type === 'gitlab' || source.type === 'bitbucket')) {
          source = { ...source, path: options.path };
        }

        // Convert HTTPS to SSH if --ssh flag is set or SSH keys are detected
        if (useSSH && source.type === 'github' && source.url.startsWith('https://')) {
          const match = source.url.match(/^https:\/\/github\.com\/([^\/]+)\/([^\/]+)/);
          if (match) {
            const perm = await checkSSHPermissions();
            if (!perm.ok) warning(`SSH permissions: ${perm.message}`);
            const conn = testSSHConnection('github.com');
            if (conn.ok) {
              source = { ...source, type: 'ssh', url: `git@github.com:${match[1]}/${match[2]}.git` };
              info('Using SSH (keys verified)');
            } else {
              warning(`SSH connectivity: ${conn.message}. Using HTTPS instead.`);
            }
          }
        }

        const s = createSpinner();
        s.start('Fetching skill from ' + source.type + '...');

        const fetchedSkill = await fetchSkill(source, { quiet: process.stdin.isTTY });

        s.stop('Skill fetched');

        let targets: string[];
        if (options.all) {
          targets = getSupportedAgents().map(a => a.name);
        } else if (options.targets) {
          targets = options.targets.split(',').map(t => t.trim());
        } else if (process.stdin.isTTY) {
          const agents = getAllAgents();
          const selected = await selectAgents(agents, {
            useGlobal: options.global,
            message: `Select agents to install "${fetchedSkill.manifest.name}" to:`,
          });
          if (selected === null || selected.length === 0) {
            setCancelled();
            cancel('Install cancelled.');
            return;
          }
          targets = selected;
        } else {
          targets = getSupportedAgents().map(a => a.name);
        }

        await installSkill(fetchedSkill, targets, options.global);

        log.success('Successfully installed "' + fetchedSkill.manifest.name + '"');
      } catch (err) {
        error('Install failed: ' + err);
        process.exit(1);
      }
    });
}

export function createInstallCommand(): Command {
  return createInstallCommandInternal();
}

export function createAddCommand(): Command {
  const installCmd = createInstallCommandInternal();
  return new Command('add')
    .description('Install a skill from Git repo (alias for install)')
    .argument('<source>', 'GitHub owner/repo, GitLab/Bitbucket URL, or owner/repo@skill-name')
    .option('-t, --targets <agents>', 'Comma-separated list of target agents (cursor, vscode, claude-code, etc.)')
    .option('-a, --all', 'Install to all supported agents (skips interactive selection)')
    .option('-g, --global', 'Install to global folder')
    .option('-p, --path <path>', 'Path to skill subdirectory')
    .option('-s, --skill <name>', 'Skill name (uses skills/<name> as path)')
    .option('--list', 'List skills in repo without installing')
    .option('--token <token>', 'Authentication token')
    .option('--ssh', 'Force SSH')
    .option('--npm', 'Treat input as npm package')
    .action(async (source: string, options: Record<string, unknown>) => {
      if (options.list) {
        try {
          const resolved = source.startsWith('npm:') ? source.slice(5) : source;
          let sourceObj = resolveSkillInput(resolved);

          // For registry sources, resolve to the GitHub URL via registry lookup
          if (sourceObj.type === 'registry') {
            const { getSkillFromRegistry } = await import('../registry');
            const regManifest = await getSkillFromRegistry(sourceObj.url);
            if (regManifest?.repository?.includes('github.com')) {
              const match = regManifest.repository.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)(?:\/tree\/[^/]+\/(.+))?/);
              const cloneUrl = match ? `https://github.com/${match[1]}` : regManifest.repository.replace(/\/tree\/[^/]+\/.*$/, '');
              sourceObj = { type: 'github', url: cloneUrl, path: match?.[2] };
            }
          }

          if (sourceObj.type !== 'github' && sourceObj.type !== 'ssh' && sourceObj.type !== 'gitlab' && sourceObj.type !== 'bitbucket') {
            error('--list only works with Git repositories');
            return;
          }
          const { execSync } = await import('child_process');
          const tempDir = path.join(os.tmpdir(), 'skills-list-' + Date.now());
          let cloneUrl = sourceObj.url;
          if (sourceObj.type === 'ssh') {
            cloneUrl = sourceObj.url.replace('git@', 'https://').replace(':', '/').replace('.git', '');
          }
          execSync(`git clone --depth 1 "${cloneUrl}" "${tempDir}"`, { stdio: 'pipe' });
          const { removeDir } = await import('../utils/file');
          const { readSkillManifest } = await import('../utils/manifest');

          // Recursively find all dirs with SKILL.md (same as scan command)
          function findAllSkillDirsForAddList(root: string, depth = 0): string[] {
            if (depth > 4) return [];
            let entries: string[];
            try { entries = fs.readdirSync(root).filter((e: string) => e !== '.git'); }
            catch { return []; }
            const results: string[] = [];
            for (const entry of entries) {
              const full = path.join(root, entry);
              try { if (!fs.statSync(full).isDirectory()) continue; } catch { continue; }
              if (fs.existsSync(path.join(full, 'SKILL.md'))) {
                results.push(full);
              } else {
                results.push(...findAllSkillDirsForAddList(full, depth + 1));
              }
            }
            return results;
          }

          const skillDirs = findAllSkillDirsForAddList(tempDir);
          if (skillDirs.length > 0) {
            header(`Skills in ${source}:`);
            const seen = new Set<string>();
            for (const d of skillDirs) {
              const manifest = await readSkillManifest(d);
              if (manifest && !seen.has(manifest.name.toLowerCase())) {
                seen.add(manifest.name.toLowerCase());
                console.log(`  ${colors.bold(manifest.name)} - ${manifest.description.slice(0, 50)}${manifest.description.length > 50 ? '...' : ''}`);
              }
            }
          } else {
            info('No skills found in repo.');
          }
          await removeDir(tempDir);
        } catch (err) {
          error('List failed: ' + err);
        }
        return;
      }
      // Build args array to delegate to install command
      const args = [source];
      const opts = { ...options };
      delete opts.list;
      if (opts.targets) { args.push('-t', opts.targets as string); }
      if (opts.all) { args.push('-a'); }
      if (opts.global) { args.push('-g'); }
      if (opts.path) { args.push('-p', opts.path as string); }
      if (opts.skill) { args.push('-s', opts.skill as string); }
      if (opts.token) { args.push('--token', opts.token as string); }
      if (opts.ssh) { args.push('--ssh'); }
      if (opts.npm) { args.push('--npm'); }
      const installCmd = createInstallCommandInternal();
      await installCmd.parseAsync(args, { from: 'user' });
    });
}

export function createCheckCommand(): Command {
  return new Command('check')
    .description('Check installed skills with source and version info')
    .option('-v, --verbose', 'Show verbose output')
    .action(async (options: { verbose?: boolean }) => {
      try {
        const skills = await listInstalledSkills();
        if (skills.length === 0) {
          info('No skills installed.');
          return;
        }
        header(`Installed Skills (${skills.length}):`);
        const rows = skills.map(s => [
          s.manifest.name,
          s.manifest.version,
          s.source.type + ': ' + (s.source.url || s.localPath || '-'),
        ]);
        table(['Name', 'Version', 'Source'], rows);
        if (options.verbose) {
          for (const s of skills) {
            console.log(`\n${colors.bold(s.manifest.name)}`);
            console.log(`  Path: ${s.localPath}`);
            console.log(`  Source: ${s.source.type} - ${s.source.url}`);
          }
        }
      } catch (err) {
        error('Check failed: ' + err);
      }
    });
}

export function createListCommand(): Command {
  return new Command('list')
    .description('List installed skills')
    .option('-v, --verbose', 'Show verbose output')
    .action(async (options: { verbose?: boolean }) => {
      try {
        const skills = await listInstalledSkills();

        if (skills.length === 0) {
          info('No skills installed yet.');
          info('Run "skills install <skill>" to install a skill.');
          return;
        }

        header(`Installed Skills (${skills.length}):`);

        if (options.verbose) {
          for (const skill of skills) {
            console.log(`\n${colors.bold(skill.manifest.name)}`);
            console.log(`  Description: ${skill.manifest.description}`);
            console.log(`  Version: ${skill.manifest.version}`);
            console.log(`  Author: ${skill.manifest.author}`);
            console.log(`  Agents: ${skill.manifest.agents.join(', ') || 'none'}`);
            console.log(`  Tags: ${skill.manifest.tags.join(', ') || 'none'}`);
            if (skill.localPath) {
              console.log(`  Path: ${skill.localPath}`);
            }
          }
        } else {
          const rows = skills.map(skill => [
            skill.manifest.name,
            skill.manifest.version,
            skill.manifest.agents.join(', ') || '-',
          ]);
          table(['Name', 'Version', 'Agents'], rows);
        }
      } catch (err) {
        error(`List failed: ${err}`);
      }
    });
}

export function createRemoveCommand(): Command {
  return new Command('remove')
    .description('Remove an installed skill')
    .argument('[name]', 'Skill name to remove (omit for interactive selection)')
    .option('-a, --agents <agents>', 'Comma-separated agents to remove from (default: all)')
    .option('--keep-cache', 'Only remove from agents, keep in local cache')
    .action(async (name: string | undefined, options: { agents?: string; keepCache?: boolean }) => {
      try {
        const skills = await listInstalledSkills();
        if (skills.length === 0) {
          info('No skills installed.');
          return;
        }

        let skillNames: string[];
        if (name) {
          const exists = skills.some((s) => s.manifest.name === name);
          if (!exists) {
            error(`Skill "${name}" is not installed.`);
            return;
          }
          skillNames = [name];
        } else if (process.stdin.isTTY) {
          const selected = await selectSkills(skills, { message: 'Select skills to remove:' });
          if (selected === null || selected.length === 0) {
            setCancelled();
            cancel('Remove cancelled.');
            return;
          }
          skillNames = selected;
        } else {
          error('Skill name required when not in interactive mode. Run "skills remove <name>".');
          return;
        }

        let agents: string[] | undefined;
        if (options.agents) {
          agents = options.agents.split(',').map((a) => a.trim());
        } else if (process.stdin.isTTY && skillNames.length === 1) {
          const allAgents = getAllAgents();
          const agentsWithSkill: typeof allAgents = [];
          for (const a of allAgents) {
            const folder = getAgentSkillFolder(a.name);
            if (folder && await fileExists(path.join(folder, skillNames[0]!))) {
              agentsWithSkill.push(a);
            }
          }
          if (agentsWithSkill.length > 0) {
            const selected = await selectAgents(agentsWithSkill, {
              message: `Remove "${skillNames[0]}" from which agents?`,
              useGlobal: false,
            });
            if (selected === null) {
              setCancelled();
              cancel('Remove cancelled.');
              return;
            }
            agents = selected.length > 0 ? selected : undefined;
          }
        }

        for (const skillName of skillNames) {
          await removeSkill(skillName, {
            agents,
            keepCache: options.keepCache,
          });
        }
      } catch (err) {
        error('Remove failed: ' + err);
      }
    });
}

export function createValidateCommand(): Command {
  return new Command('validate')
    .description('Validate a skill manifest')
    .argument('[path]', 'Path to skill directory (defaults to current directory)')
    .action(async (skillPath?: string) => {
      try {
        const targetPath = skillPath || process.cwd();
        const { readSkillManifest } = await import('../utils/manifest');

        const manifest = await readSkillManifest(targetPath);

        if (!manifest) {
          error('No SKILL.md found.');
          return;
        }

        const result = validateSkill(manifest);

        if (result.valid) {
          success('Skill manifest is valid!');
          console.log(`\n${colors.bold('Name:')} ${manifest.name}`);
          console.log(`${colors.bold('Version:')} ${manifest.version}`);
          console.log(`${colors.bold('Agents:')} ${manifest.agents.join(', ')}`);
        } else {
          error('Skill manifest has errors:');
          result.errors.forEach(e => console.log(`  - ${e}`));
        }
      } catch (err) {
        error(`Validate failed: ${err}`);
      }
    });
}

export function createSyncCommand(): Command {
  return new Command('sync')
    .description('Sync installed skills to all configured targets')
    .option('-a, --agents <agents>', 'Comma-separated list of agents')
    .action(async (options: { agents?: string }) => {
      try {
        const config = await loadConfig();
        const skills = await listInstalledSkills();

        if (skills.length === 0) {
          info('No skills to sync.');
          return;
        }

        const targets = options.agents
          ? options.agents.split(',').map(t => t.trim())
          : config.targets;

        if (targets.length === 0) {
          info('No targets configured. Use --agents or configure targets with "skills target add"');
          const agents = getSupportedAgents();
          if (agents.length > 0) {
            info(`Detected agents: ${agents.map(a => a.name).join(', ')}`);
          }
          return;
        }

        const s = createSpinner();
        s.start(`Syncing ${skills.length} skill(s) to ${targets.length} target(s)...`);

        for (const skill of skills) {
          for (const target of targets) {
            const { installToAgent } = await import('../skills');
            await installToAgent(skill, target);
          }
        }

        s.stop('Sync complete');
        log.success('Sync complete!');
      } catch (err) {
        error(`Sync failed: ${err}`);
      }
    });
}

export function createUpdateCommand(): Command {
  const syncCmd = createSyncCommand();
  return new Command('update')
    .description('Update skills - sync from cache to targets (alias for sync)')
    .option('-a, --agents <agents>', 'Comma-separated list of agents')
    .option('--all', 'Sync to all supported agents')
    .action(async (options: { agents?: string; all?: boolean }) => {
      try {
        const config = await loadConfig();
        const skills = await listInstalledSkills();
        if (skills.length === 0) {
          info('No skills to update.');
          return;
        }
        const targets = options.all
          ? getSupportedAgents().map(a => a.name)
          : options.agents
            ? options.agents.split(',').map(t => t.trim())
            : config.targets.length > 0
              ? config.targets
              : getSupportedAgents().map(a => a.name);
        if (targets.length === 0) {
          info('No targets. Use --agents or --all');
          return;
        }
        const s = createSpinner();
        s.start(`Updating ${skills.length} skill(s) to ${targets.length} agent(s)...`);
        for (const skill of skills) {
          for (const target of targets) {
            const { installToAgent } = await import('../skills');
            await installToAgent(skill, target);
          }
        }
        s.stop('Update complete');
        log.success('Update complete!');
      } catch (err) {
        error(`Update failed: ${err}`);
      }
    });
}

export function createConfigCommand(): Command {
  const configCmd = new Command('config')
    .description('Manage configuration')
    .addHelpCommand(false);

  configCmd
    .command('show')
    .description('Show current configuration')
    .action(async () => {
      const config = await loadConfig();
      header('Current Configuration:');
      console.log(`Registry URL: ${config.registryUrl}`);
      console.log(`Cache Dir: ${config.cacheDir}`);
      console.log(`Sources: ${config.sources.length > 0 ? config.sources.map(s => s.url).join(', ') : 'none'}`);
      console.log(`Targets: ${config.targets.length > 0 ? config.targets.join(', ') : 'none'}`);
    });

  const sourceCmd = new Command('source').description('Manage skill sources');
  sourceCmd
    .command('add')
    .description('Add a skill source')
    .argument('<url>', 'Source URL (GitHub repo or npm package)')
    .action(async (url: string) => {
      const { addSource } = await import('../config');
      await addSource({ type: 'github', url });
      success(`Added source: ${url}`);
    });

  sourceCmd
    .command('remove')
    .description('Remove a skill source')
    .argument('<url>', 'Source URL to remove')
    .action(async (url: string) => {
      const { removeSource } = await import('../config');
      await removeSource(url);
      success(`Removed source: ${url}`);
    });

  const targetCmd = new Command('target').description('Manage target agents');
  targetCmd
    .command('add')
    .description('Add target agent(s)')
    .argument('<agents...>', 'Agent names (e.g., cursor, claude-code, windsurf)')
    .action(async (agents: string[]) => {
      for (const agent of agents) {
        await addTarget(agent);
      }
      success(`Added target(s): ${agents.join(', ')}`);
    });

  targetCmd
    .command('remove')
    .description('Remove a target agent')
    .argument('<agent>', 'Agent name to remove')
    .action(async (agent: string) => {
      await removeTarget(agent);
      success(`Removed target: ${agent}`);
    });

  configCmd.addCommand(sourceCmd);
  configCmd.addCommand(targetCmd);

  configCmd
    .command('agents')
    .description('List all supported agents with paths and detection status')
    .action(async () => {
      const agents = getAllAgents();
      const { getAgentSkillFolder } = await import('../config');
      header('Supported Agents:');

      const rows = agents.map(a => [
        a.displayName ?? a.name,
        getAgentSkillFolder(a.name, false),
        a.supported ? colors.success('✓') : colors.dim('○'),
        a.detected ? colors.success('✓') : colors.dim('○'),
      ]);

      table(['Agent', 'Path', 'Supported', 'Detected'], rows);
    });

  return configCmd;
}

export function createScanCommand(): Command {
  return new Command('scan')
    .description('Scan a skill for security risk — accepts a local path or a GitHub URL')
    .argument('<source>', 'Local path, GitHub URL, or owner/repo')
    .argument('[skill]', 'Skill name when source is a remote repo')
    .option('-s, --skill <name>', 'Skill name in remote repo (alias for the [skill] argument)')
    .option('-j, --json', 'Output raw JSON')
    .action(async (source: string, skillArg: string | undefined, options: { skill?: string; json?: boolean }) => {
      const skillName = options.skill ?? skillArg;
      const { default: fs } = await import('fs-extra');
      const { default: path } = await import('path');
      const { execSync } = await import('child_process');

      const targets: string[] = [];
      let tempDir: string | undefined;

      const isRemote = source.startsWith('http://') || source.startsWith('https://') ||
        source.startsWith('git@') || /^[\w-]+\/[\w.-]+$/.test(source);

      if (isRemote) {
        // ── Clone repo and resolve skill path(s) directly ─────────────────
        const sourceObj = resolveSkillInput(source);
        const cloneUrl = sourceObj.url;
        // treeSubdir: path extracted from a GitHub /tree/main/... URL
        const treeSubdir = sourceObj.path ?? '';

        const s = createSpinner();
        s.start('Cloning repository...');
        tempDir = path.join(os.tmpdir(), 'skills-scan-' + Date.now());
        try {
          execSync(`git clone --depth 1 "${cloneUrl}" "${tempDir}"`, { stdio: 'pipe' });
          s.stop('Cloned');
        } catch (err) {
          s.stop('Failed');
          error(`Clone failed: ${err}`);
          process.exit(1);
        }

        // Search non-dot dirs recursively (up to maxDepth) for a named skill dir
        // or for any dir containing SKILL.md when no name given.
        function findSkillByName(root: string, name: string, depth = 0): string | null {
          if (depth > 4) return null;
          let entries: string[];
          try { entries = fs.readdirSync(root).filter((e: string) => !e.startsWith('.')); }
          catch { return null; }
          for (const entry of entries) {
            const full = path.join(root, entry);
            if (!fs.statSync(full).isDirectory()) continue;
            if (entry === name && fs.existsSync(path.join(full, 'SKILL.md'))) return full;
            const found = findSkillByName(full, name, depth + 1);
            if (found) return found;
          }
          return null;
        }

        function findAllSkillDirs(root: string, depth = 0): string[] {
          if (depth > 4) return [];
          let entries: string[];
          try { entries = fs.readdirSync(root).filter((e: string) => !e.startsWith('.')); }
          catch { return []; }
          const results: string[] = [];
          for (const entry of entries) {
            const full = path.join(root, entry);
            if (!fs.statSync(full).isDirectory()) continue;
            if (fs.existsSync(path.join(full, 'SKILL.md'))) {
              results.push(full);
            } else {
              results.push(...findAllSkillDirs(full, depth + 1));
            }
          }
          return results;
        }

        if (skillName) {
          if (treeSubdir) {
            // Tree URL already narrows the location — trust it
            targets.push(path.join(tempDir, treeSubdir, skillName));
          } else {
            // No tree path: try skills/<name>, then search whole repo
            const defaultPath = path.join(tempDir, 'skills', skillName);
            if (fs.existsSync(defaultPath)) {
              targets.push(defaultPath);
            } else {
              const found = findSkillByName(tempDir, skillName);
              if (found) {
                targets.push(found);
              } else {
                error(`Skill "${skillName}" not found in repository`);
                process.exit(1);
              }
            }
          }
        } else if (treeSubdir) {
          // Tree URL points to a directory — list non-dot subdirs
          const baseDir = path.join(tempDir, treeSubdir);
          if (fs.existsSync(baseDir)) {
            const entries = fs.readdirSync(baseDir).filter((e: string) => !e.startsWith('.'));
            for (const entry of entries) {
              const full = path.join(baseDir, entry);
              if (fs.statSync(full).isDirectory()) targets.push(full);
            }
          }
        } else {
          // No tree path, no skill — find all SKILL.md dirs in repo
          targets.push(...findAllSkillDirs(tempDir));
        }

        if (targets.length === 0) {
          error('No skills found to scan in the repository');
          process.exit(1);
        }
      } else {
        // ── Local path ────────────────────────────────────────────────────
        const resolved = path.resolve(source);
        if (!fs.existsSync(resolved)) {
          error(`Path not found: ${resolved}`);
          process.exit(1);
        }

        const stat = fs.statSync(resolved);
        if (stat.isDirectory()) {
          const entries = fs.readdirSync(resolved);
          for (const entry of entries) {
            const full = path.join(resolved, entry);
            if (fs.statSync(full).isFile() && entry.endsWith('.md')) {
              targets.push(full);
            }
          }
          if (targets.length === 0) targets.push(resolved);
        } else {
          targets.push(resolved);
        }
      }

      const riskColor: Record<string, (s: string) => string> = {
        MINIMAL: colors.success,
        LOW:     colors.success,
        MODERATE: colors.warning,
        HIGH:    colors.warning,
        CRITICAL: colors.error,
      };

      const dimColor = (v: number) =>
        v >= 7 ? colors.error : v >= 4 ? colors.warning : colors.success;

      let hasBlock = false;

      for (const target of targets) {
        let report;
        try {
          report = scanSkill(target);
        } catch (err) {
          error(`Scan failed for ${target}: ${err}`);
          continue;
        }

        if (options.json) {
          console.log(JSON.stringify(report, null, 2));
          continue;
        }

        const skillName  = path.basename(target);
        const colorFn    = riskColor[report.risk_level] ?? colors.dim;
        const score      = report.risk_score.toFixed(2);

        // ── Score gauge (20 chars wide) ───────────────────────────────────
        const filled   = Math.round((report.risk_score / 10) * 20);
        const gauge    = colorFn('█'.repeat(filled)) + colors.dim('░'.repeat(20 - filled));

        // ── Dimension bars ────────────────────────────────────────────────
        const dims = report.dimensions;
        const dimRows: [string, number][] = [
          ['Execution',    dims.E],
          ['Intent',       dims.I],
          ['Data',         dims.D],
          ['Privilege',    dims.P],
          ['Supply Chain', dims.S],
          ['Trust',        dims.T],
        ];
        const dimLines = dimRows.map(([name, val]) => {
          const bar    = dimColor(val)('█'.repeat(val)) + colors.dim('░'.repeat(10 - val));
          const flag   = val >= 7 ? colors.error(' ●') : val >= 4 ? colors.warning(' ●') : '';
          return `${colors.dim(name.padEnd(13))}  ${bar}  ${String(val).padStart(2)}/10${flag}`;
        });

        // ── Issues ────────────────────────────────────────────────────────
        const issueLines: string[] = [];
        for (const [dim, items] of Object.entries(report.issues)) {
          issueLines.push('');
          issueLines.push(colors.bold(dim));
          for (const item of items) {
            issueLines.push(`  ${colors.dim('›')} ${item}`);
          }
        }

        // ── Alerts ───────────────────────────────────────────────────────
        const alerts: string[] = [];
        if (report.instant_block_trigger) {
          alerts.push(colors.error(`⚡ Instant block: ${report.instant_block_trigger}`));
        }
        if (report.lethal_trifecta_active) {
          alerts.push(colors.error('⚠  Lethal Trifecta active — 1.4× score multiplier'));
        }

        // ── Assemble note body ────────────────────────────────────────────
        const lines: string[] = [
          `${gauge}  ${colorFn(colors.bold(report.risk_level))}  ${colors.dim(score + '/10')}`,
          '',
          `${colors.dim('Action')}   ${report.action === 'ALLOW' ? colors.success('✓ ALLOW') : report.action === 'WARN' ? colors.warning('⚠ WARN') : colors.error('✗ BLOCK')}`,
          ...(report.domains.length > 0
            ? [`${colors.dim('Domains')}  ${report.domains.join(colors.dim(' · '))}`]
            : []),
          ...(alerts.length > 0 ? ['', ...alerts] : []),
          '',
          colors.dim('── Dimensions ──────────────────────────────────────'),
          '',
          ...dimLines,
          ...(issueLines.length > 0
            ? ['', colors.dim('── Issues ──────────────────────────────────────────'), ...issueLines]
            : []),
        ];

        note(lines.join('\n'), skillName);

        if (report.action === 'BLOCK') {
          log.error(`"${skillName}" is BLOCKED and cannot be installed.`);
          hasBlock = true;
        } else if (report.action === 'WARN') {
          log.warn(`"${skillName}" passed with warnings — review issues above.`);
        } else {
          log.success(`"${skillName}" is safe to install.`);
        }
      }

      if (hasBlock) process.exit(2);
    });
}

export function createUpdateRegistryCommand(): Command {
  return new Command('update-registry')
    .description('Update local registry cache from remote')
    .action(async () => {
      try {
        const s = createSpinner();
        s.start('Updating registry...');
        const config = await loadConfig();
        const index = await fetchRegistryIndex(config.registryUrl);

        if (!index) {
          s.stop('Failed');
          error('Failed to fetch registry. Check your internet connection.');
          return;
        }

        await saveRegistryCache(index);

        s.stop('Updated');
        log.success(`Registry updated with ${index.skills.length} skills`);
      } catch (err) {
        error(`Update failed: ${err}`);
      }
    });
}
