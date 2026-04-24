import { Command } from 'commander';
import { readSkillManifest } from '../utils/manifest';
import { ensureDir, fileExists, getSkillsDir } from '../utils/file';
import { success, error, info, header } from '../utils/output';
import * as path from 'path';
import * as os from 'os';
import fs from 'fs-extra';

export function createPublishCommand(): Command {
  return new Command('publish')
    .description('Publish a skill to share')
    .argument('[path]', 'Path to skill directory (defaults to current directory)')
    .option('-o, --output <dir>', 'Output directory for published skill')
    .action(async (skillPath: string | undefined, options: { output?: string }) => {
      try {
        const targetPath = skillPath || process.cwd();
        
        info('Publishing skill from ' + targetPath + '...');
        
        const manifest = await readSkillManifest(targetPath);
        
        if (!manifest) {
          error('No SKILL.md found. Are you in a skill directory?');
          return;
        }

        if (options.output) {
          await ensureDir(options.output);
          const destPath = path.join(options.output, manifest.name);
          await fs.copy(targetPath, destPath, { overwrite: true });
          success('Published to ' + destPath);
          
          info('To share this skill:');
          info('  1. Push to GitHub: git init && git add . && git commit -m "Initial commit"');
          info('  2. Share the URL: https://github.com/your-username/your-repo');
          return;
        }

        const publishDir = path.join(os.homedir(), '.ai-skills-registry', 'published');
        await ensureDir(publishDir);
        
        const skillPublishDir = path.join(publishDir, manifest.name);
        await fs.copy(targetPath, skillPublishDir, { overwrite: true });
        
        success('Published to local registry: ' + skillPublishDir);
        
        info('\nTo share this skill:');
        info('  Option 1: Push to GitHub and share the URL');
        info('  Option 2: Use "skills config source add" to add your local published skills');
        
      } catch (err) {
        error('Publish failed: ' + err);
      }
    });
}

export function createExportCommand(): Command {
  return new Command('export')
    .description('Export an installed skill as a tarball')
    .argument('<name>', 'Skill name to export')
    .option('-o, --output <file>', 'Output file path')
    .action(async (name: string, options: { output?: string }) => {
      try {
        const skillsDir = getSkillsDir();
        const skillPath = path.join(skillsDir, name);
        
        if (!(await fileExists(skillPath))) {
          error('Skill "' + name + '" not found.');
          return;
        }
        
        const outputFile = options.output || path.join(process.cwd(), name + '.tar.gz');
        
        const { execSync } = await import('child_process');
        execSync('tar -czf "' + outputFile + '" -C "' + skillsDir + '" "' + name + '"', {
          stdio: 'inherit',
        });
        
        success('Exported to ' + outputFile);
      } catch (err) {
        error('Export failed: ' + err);
      }
    });
}

export function createImportCommand(): Command {
  return new Command('import')
    .description('Import a skill from a tarball or directory')
    .argument('<source>', 'Source path (tarball or directory)')
    .option('-n, --name <name>', 'Name for the imported skill')
    .action(async (source: string, options: { name?: string }) => {
      try {
        const skillsDir = getSkillsDir();
        
        if (source.endsWith('.tar.gz') || source.endsWith('.tgz')) {
          const skillName = options.name || path.basename(source, '.tar.gz');
          const tempDir = path.join(os.tmpdir(), 'ai-skills-import');
          
          const { execSync } = await import('child_process');
          execSync('mkdir -p "' + tempDir + '" && tar -xzf "' + source + '" -C "' + tempDir + '"', {
            stdio: 'pipe',
          });
          
          const extractedDirs = await fs.readdir(tempDir);
          const firstDir = extractedDirs[0];
          if (!firstDir) {
            error('No directory found in imported archive.');
            return;
          }
          const extractedDir = path.join(tempDir, firstDir);
          
          const manifest = await readSkillManifest(extractedDir);
          if (!manifest) {
            error('No SKILL.md found in imported archive.');
            return;
          }
          
          const targetName = options.name || manifest.name;
          await fs.copy(extractedDir, path.join(skillsDir, targetName));
          
          success('Imported skill as "' + targetName + '"');
        } else {
          const manifest = await readSkillManifest(source);
          if (!manifest) {
            error('No SKILL.md found in source directory.');
            return;
          }
          
          const targetName = options.name || manifest.name;
          await fs.copy(source, path.join(skillsDir, targetName));
          
          success('Imported skill as "' + targetName + '"');
        }
      } catch (err) {
        error('Import failed: ' + err);
      }
    });
}

export function createGenerateRegistryCommand(): Command {
  return new Command('generate-registry')
    .description('Generate registry index.json from installed skills')
    .option('-o, --output <file>', 'Output file path (default: index.json)')
    .option('-p, --pretty', 'Pretty print JSON')
    .action(async (options: { output?: string; pretty?: boolean }) => {
      try {
        const skillsDir = getSkillsDir();
        const { listDirs, readJson } = await import('../utils/file');
        const { readSkillManifest } = await import('../utils/manifest');
        
        const skillDirs = await listDirs(skillsDir);
        const skills = [];
        
        for (const dir of skillDirs) {
          const manifest = await readSkillManifest(path.join(skillsDir, dir));
          if (manifest) {
            skills.push(manifest);
          }
        }
        
        const registry = {
          version: '1.0.0',
          updatedAt: new Date().toISOString(),
          skills,
        };
        
        const outputFile = options.output || 'index.json';
        const content = options.pretty 
          ? JSON.stringify(registry, null, 2) 
          : JSON.stringify(registry);
        
        await fs.writeFile(outputFile, content, 'utf-8');
        
        success('Generated registry with ' + skills.length + ' skill(s)');
        info('Output: ' + outputFile);
        
        info('\nTo publish:');
        info('  1. git init');
        info('  2. git add .');
        info('  3. git commit -m "Add skills registry"');
        info('  4. git remote add origin https://github.com/your-username/your-repo.git');
        info('  5. git push origin main');
        
      } catch (err) {
        error('Generate failed: ' + err);
      }
    });
}
