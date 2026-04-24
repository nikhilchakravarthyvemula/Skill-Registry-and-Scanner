/**
 * @clack/prompts integration - intro, outro, spinner, log.
 * Uses TTY detection so we don't break non-interactive usage (CI, pipes).
 */
import {
  outro,
  spinner,
  log,
  cancel,
  isCancel,
  type SpinnerOptions,
  type SpinnerResult,
} from '@clack/prompts';

const isInteractive = () => process.stdin.isTTY && process.stdout.isTTY;

// 256-color grays - visible on both light and dark backgrounds (like Skills)
const RESET = '\x1b[0m';
const DIM = '\x1b[38;5;102m';
const TEXT = '\x1b[38;5;145m';

const LOGO_LINES = [
  ' █████╗ ██╗    ███████╗██╗  ██╗██╗██╗     ██╗     ███████╗',
  '██╔══██╗██║    ██╔════╝██║ ██╔╝██║██║     ██║     ██╔════╝',
  '███████║██║    ███████╗█████╔╝ ██║██║     ██║     ███████╗',
  '██╔══██║██║    ╚════██║██╔═██╗ ██║██║     ██║     ╚════██║',
  '██║  ██║██║    ███████║██║  ██╗██║███████╗███████╗███████║',
  '╚═╝  ╚═╝╚═╝    ╚══════╝╚═╝  ╚═╝╚═╝╚══════╝╚══════╝╚══════╝',
];

const GRAYS = [
  '\x1b[38;5;250m',
  '\x1b[38;5;248m',
  '\x1b[38;5;245m',
  '\x1b[38;5;243m',
  '\x1b[38;5;240m',
  '\x1b[38;5;238m',
];

function showLogo(): void {
  console.log();
  LOGO_LINES.forEach((line, i) => {
    console.log(`${GRAYS[i]}${line}${RESET}`);
  });
}

let _introShown = false;
let _outroShown = false;
let _cancelled = false;

export function showIntro(): void {
  if (isInteractive() && !_introShown) {
    _introShown = true;
    showLogo();
    console.log();
    console.log(`${DIM}Manage and sync AI agent skills across 45+ AI coding agents${RESET}`);
    console.log();
    console.log(
      `  ${DIM}$${RESET} ${TEXT}ai-skills install${RESET} ${DIM}<skill>${RESET}    ${DIM}Install a skill${RESET}`
    );
    console.log(
      `  ${DIM}$${RESET} ${TEXT}ai-skills remove${RESET} ${DIM}[name]${RESET}      ${DIM}Remove installed skills${RESET}`
    );
    console.log(
      `  ${DIM}$${RESET} ${TEXT}ai-skills list${RESET}              ${DIM}List installed skills${RESET}`
    );
    console.log(
      `  ${DIM}$${RESET} ${TEXT}ai-skills search${RESET} ${DIM}<query>${RESET}     ${DIM}Search for skills${RESET}`
    );
    console.log();
    console.log(
      `  ${DIM}$${RESET} ${TEXT}ai-skills sync${RESET}              ${DIM}Sync to configured agents${RESET}`
    );
    console.log(
      `  ${DIM}$${RESET} ${TEXT}ai-skills config${RESET}            ${DIM}Manage configuration${RESET}`
    );
    console.log();
    console.log(`${DIM}try:${RESET} ai-skills install vercel-labs/agent-skills`);
    console.log();
  }
}

export function setCancelled(): void {
  _cancelled = true;
}

export function showOutro(message?: string): void {
  if (isInteractive() && !_outroShown && !_cancelled) {
    _outroShown = true;
    outro(message ?? "You're all set!");
  }
}

export function createSpinner(opts?: SpinnerOptions): SpinnerResult {
  return spinner(opts);
}

export { log, cancel, isCancel };
