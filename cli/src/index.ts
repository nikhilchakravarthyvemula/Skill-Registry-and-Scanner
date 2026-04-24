#!/usr/bin/env node

import { Command } from 'commander';
import { ensureDir, getSkillsDir } from './utils/file';
import { showIntro, showOutro } from './utils/clack';
import {
  createSearchCommand,
  createInstallCommand,
  createAddCommand,
  createListCommand,
  createCheckCommand,
  createRemoveCommand,
  createValidateCommand,
  createSyncCommand,
  createUpdateCommand,
  createConfigCommand,
  createUpdateRegistryCommand,
  createScanCommand,
} from './commands';
import {
  createPublishCommand,
  createExportCommand,
  createImportCommand,
  createGenerateRegistryCommand,
} from './commands/publish';
import {
  createInitCommand,
  createInfoCommand,
  createSubmitRepoCommand,
} from './commands/extended';

const program = new Command();

program
  .name('ai-skills-registry-cli')
  .description('AI Skills Registry CLI - Manage and sync AI agent skills')
  .version('1.0.0');

program.hook('preAction', async () => {
  await ensureDir(getSkillsDir());
  showIntro();
});

program.hook('postAction', async () => {
  showOutro();
});

program.addCommand(createSearchCommand());
program.addCommand(createInstallCommand());
program.addCommand(createAddCommand());
program.addCommand(createListCommand());
program.addCommand(createCheckCommand());
program.addCommand(createRemoveCommand());
program.addCommand(createInitCommand());
program.addCommand(createValidateCommand());
program.addCommand(createSyncCommand());
program.addCommand(createUpdateCommand());
program.addCommand(createConfigCommand());
program.addCommand(createUpdateRegistryCommand());
program.addCommand(createScanCommand());
program.addCommand(createPublishCommand());
program.addCommand(createExportCommand());
program.addCommand(createImportCommand());
program.addCommand(createGenerateRegistryCommand());
program.addCommand(createInfoCommand());
program.addCommand(createSubmitRepoCommand());

program.parse();
