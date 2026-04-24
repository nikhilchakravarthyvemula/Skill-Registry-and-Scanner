import { Command } from 'commander';
import { readSkillManifest } from '../utils/manifest';
import { ensureDir, fileExists, getSkillsDir } from '../utils/file';
import { success, error, info, header, table, colors } from '../utils/output';
import * as path from 'path';
import * as os from 'os';
import fs from 'fs-extra';
import { listInstalledSkills, fetchSkill, resolveSkillInput } from '../skills';
import { getSupportedAgents, getAllAgents, loadConfig } from '../config';

export function createInitCommand(): Command {
  return new Command('init')
    .description('Create a new skill from template in current directory')
    .argument('<name>', 'Name for the new skill')
    .option('-d, --description <text>', 'Skill description')
    .option('-a, --author <name>', 'Author name')
    .option('-t, --tags <tags>', 'Comma-separated tags')
    .option('-g, --agents <agents>', 'Comma-separated list of supported agents')
    .action(async (name: string, options: { description?: string; author?: string; tags?: string; agents?: string }) => {
      try {
        const skillDir = path.join(process.cwd(), name);
        
        if (await fileExists(skillDir)) {
          error('Directory "' + name + '" already exists.');
          return;
        }

        await ensureDir(skillDir);
        
        const agents = options.agents || 'opencode,cursor,claude-code,windsurf';
        const tags = options.tags || '';
        
        const manifest = `---
name: ${name}
description: ${options.description || 'A new AI skill'}
version: 1.0.0
author: ${options.author || 'anonymous'}
agents:
${agents.split(',').map(a => '  - ' + a.trim()).join('\n')}
tags:
${tags.split(',').map(t => '  - ' + t.trim()).join('\n') || '  - general'}
repository: ""
---

# ${name}

Describe what this skill does here.

## Usage

Explain how to use this skill.

## Examples

Provide usage examples.

## Configuration

Any specific configuration options can be documented here.
`;
        
        await fs.writeFile(path.join(skillDir, 'SKILL.md'), manifest);
        
        const readmeContent = `# ${name}

${options.description || 'A new AI skill'}

## Installation

\`\`\`bash
skills install ${name}
\`\`\`

## Usage

Describe usage here.

## Examples

Provide examples here.
`;
        
        await fs.writeFile(path.join(skillDir, 'README.md'), readmeContent);
        
        success('Created skill "' + name + '" at ' + skillDir);
        info('Edit SKILL.md to customize your skill.');
      } catch (err) {
        error('Init failed: ' + err);
      }
    });
}

export function createInfoCommand(): Command {
  return new Command('info')
    .description('Show installation status and details of a skill')
    .argument('[name]', 'Skill name (optional, lists all if not provided)')
    .option('-v, --verbose', 'Show verbose output')
    .action(async (name: string | undefined, options: { verbose?: boolean }) => {
      try {
        const config = await loadConfig();
        
        if (name) {
          const skills = await listInstalledSkills();
          const skill = skills.find(s => s.manifest.name.toLowerCase() === name.toLowerCase());
          
          if (!skill) {
            error('Skill "' + name + '" not found.');
            return;
          }
          
          header('Skill: ' + skill.manifest.name);
          console.log('Description: ' + skill.manifest.description);
          console.log('Version: ' + skill.manifest.version);
          console.log('Author: ' + skill.manifest.author);
          console.log('Repository: ' + (skill.manifest.repository || 'N/A'));
          console.log('Tags: ' + (skill.manifest.tags.join(', ') || 'none'));
          console.log('Supported Agents: ' + (skill.manifest.agents.join(', ') || 'none'));
          console.log('');
          
          const agents = getAllAgents();
          const supportedAgents = skill.manifest.agents;
          
          header('Installation Status:');
          const rows = agents.map(agent => {
            const isSupported = supportedAgents.includes(agent.name);
            const agentPath = path.join(agent.skillFolder.replace('~', os.homedir()), skill.manifest.name);
            const isInstalled = fs.existsSync(agentPath);
            
            let status = colors.dim('○');
            if (isInstalled) {
              status = colors.success('✓');
            } else if (isSupported && agent.detected) {
              status = colors.warning('○');
            }
            
            return [
              agent.name,
              status,
              agent.detected ? colors.success('✓') : colors.dim('○'),
              isSupported ? colors.success('✓') : colors.dim('○'),
            ];
          });
          
          table(['Agent', 'Installed', 'Detected', 'Supported'], rows);
          
          if (skill.localPath) {
            console.log('\nLocal Path: ' + skill.localPath);
          }
          
        } else {
          const skills = await listInstalledSkills();
          
          if (skills.length === 0) {
            info('No skills installed.');
            info('Run "skills install <skill>" to install a skill.');
            return;
          }

          header('Installed Skills (' + skills.length + '):');
          
          const rows = skills.map(skill => [
            colors.bold(skill.manifest.name),
            skill.manifest.version,
            skill.manifest.agents.length > 0 ? skill.manifest.agents.slice(0, 3).join(', ') : '-',
            skill.manifest.tags.length > 0 ? skill.manifest.tags.slice(0, 2).join(', ') : '-',
          ]);
          
          table(['Name', 'Version', 'Agents', 'Tags'], rows);
          
          console.log('\nRun "skills info <name>" for detailed information.');
        }
      } catch (err) {
        error('Info failed: ' + err);
      }
    });
}

export function createSubmitRepoCommand(): Command {
  return new Command('submit-repo')
    .description('Auto-index all skills in a GitHub repository')
    .argument('<repo>', 'GitHub repository (owner/repo or full URL)')
    .option('-o, --output <file>', 'Output file for index (default: index.json)')
    .option('-p, --path <path>', 'Path to skills directory in repo')
    .action(async (repo: string, options: { output?: string; path?: string }) => {
      try {
        info('Fetching skills from ' + repo + '...');
        
        const { execSync } = await import('child_process');
        const tempDir = path.join(os.tmpdir(), 'skills-submit-' + Date.now());
        
        let repoUrl = repo;
        if (!repoUrl.startsWith('http')) {
          repoUrl = 'https://github.com/' + repo;
        }
        
        execSync('git clone --depth 1 "' + repoUrl + '" "' + tempDir + '"', {
          stdio: 'pipe',
        });
        
        const skillsPath = options.path
          ? path.join(tempDir, options.path)
          : path.join(tempDir, 'skills');
        
        if (!(await fileExists(skillsPath))) {
          error('Skills directory not found: ' + skillsPath);
          execSync('rm -rf "' + tempDir + '"', { stdio: 'pipe' });
          return;
        }
        
        const entries = await fs.readdir(skillsPath);
        const skills = [];
        
        for (const entry of entries) {
          const entryPath = path.join(skillsPath, entry);
          const stat = await fs.stat(entryPath);
          
          if (stat.isDirectory()) {
            const manifest = await readSkillManifest(entryPath);
            if (manifest) {
              const repoPath = (options.path === '.' || !options.path)
                ? (options.path === '.' ? '' : 'skills')
                : options.path;
              const fullPath = repoPath ? repoPath + '/' + entry : entry;
              skills.push({
                ...manifest,
                repository: repoUrl + '/tree/main/' + fullPath,
              });
              success('Found skill: ' + manifest.name);
            }
          }
        }
        
        if (skills.length === 0) {
          error('No valid skills found.');
          execSync('rm -rf "' + tempDir + '"', { stdio: 'pipe' });
          return;
        }
        
        const index = {
          skills,
          updatedAt: new Date().toISOString(),
          version: '1.0.0',
        };
        
        const outputFile = options.output || path.join(process.cwd(), 'index.json');
        await fs.writeJson(outputFile, index, { spaces: 2 });
        
        success('Generated index with ' + skills.length + ' skills.');
        info('Output: ' + outputFile);
        info('');
        info('To submit to the registry:');
        info('  1. Commit the index.json to your repository');
        info('  2. Submit a PR to ' + 'https://github.com/Avik-creator/skills-registry');
        
        execSync('rm -rf "' + tempDir + '"', { stdio: 'pipe' });
        
      } catch (err) {
        error('Submit failed: ' + err);
      }
    });
}

export function createExportCommand(): Command {
  return new Command('export')
    .description('Export all skills to a specified directory')
    .option('-o, --output <dir>', 'Output directory')
    .option('-a, --agents <agents>', 'Comma-separated list of agents to export to')
    .action(async (options: { output?: string; agents?: string }) => {
      try {
        const skills = await listInstalledSkills();
        
        if (skills.length === 0) {
          error('No skills to export.');
          return;
        }
        
        const outputDir = options.output || path.join(process.cwd(), 'exported-skills');
        await ensureDir(outputDir);
        
        const targetAgents = options.agents 
          ? options.agents.split(',').map(a => a.trim())
          : getSupportedAgents().map(a => a.name);
        
        header('Exporting ' + skills.length + ' skill(s)...');
        
        for (const skill of skills) {
          const skillExportDir = path.join(outputDir, skill.manifest.name);
          await fs.copy(skill.localPath || '', skillExportDir);
          success('Exported: ' + skill.manifest.name);
        }
        
        success('All skills exported to ' + outputDir);
        
      } catch (err) {
        error('Export failed: ' + err);
      }
    });
}
