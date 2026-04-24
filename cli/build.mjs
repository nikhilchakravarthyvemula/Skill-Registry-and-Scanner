import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { execSync, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scannerDir = path.resolve(__dirname, '..', 'scanner');
const srcBinDir  = path.resolve(scannerDir, 'bin');
const dstBinDir  = path.resolve(__dirname, 'bin');

// ── 1. ESM bundle for npm publish (deps external) ─────────────────────────
await esbuild.build({
  entryPoints: ['src/index.ts'],
  platform: 'node',
  format: 'esm',
  outfile: 'dist/index.js',
  packages: 'external',
  bundle: true,
});

// ── 2. CJS bundle for pkg (all deps inlined, no external requires) ─────────
await esbuild.build({
  entryPoints: ['src/index.ts'],
  platform: 'node',
  format: 'cjs',
  outfile: 'dist/bundle.cjs',
  bundle: true,
});

// pkg can't handle dynamic import() of Node built-ins left in the CJS bundle.
// Prepend a __nodeImport shim and replace all await import("builtin") with it.
// The shim wraps the module so { default: x } destructuring works correctly.
const NODE_BUILTINS = [
  'child_process', 'fs', 'fs/promises', 'path', 'os', 'util',
  'url', 'stream', 'events', 'crypto', 'http', 'https', 'net',
];
const shim = `
const __nodeImport = (m) => {
  const mod = require(m);
  return Promise.resolve(mod && mod.__esModule ? mod : Object.assign({ default: mod }, mod));
};
`;
let cjsBundle = fs.readFileSync('dist/bundle.cjs', 'utf8');
// Strip shebang — not valid in the middle of a CJS file once we prepend the shim
if (cjsBundle.startsWith('#!')) {
  cjsBundle = cjsBundle.slice(cjsBundle.indexOf('\n') + 1);
}
for (const mod of NODE_BUILTINS) {
  cjsBundle = cjsBundle.replaceAll(`await import("${mod}")`, `await __nodeImport("${mod}")`);
  cjsBundle = cjsBundle.replaceAll(`await import('${mod}')`, `await __nodeImport('${mod}')`);
}
fs.writeFileSync('dist/bundle.cjs', shim + cjsBundle);

// ── 3. Compile Go binary for the current platform ─────────────────────────
const platformBinaryName = {
  darwin: { arm64: 'skill-scanner-darwin-arm64', x64: 'skill-scanner-darwin-amd64' },
  linux:  { x64:   'skill-scanner-linux-amd64'  },
}[process.platform]?.[process.arch];

function hasGo() {
  try { execFileSync('go', ['version'], { stdio: 'pipe' }); return true; }
  catch { return false; }
}

fs.mkdirSync(dstBinDir, { recursive: true });

if (hasGo()) {
  console.log('Go found — compiling skill-scanner...');
  fs.mkdirSync(srcBinDir, { recursive: true });

  const outName = platformBinaryName ?? 'skill-scanner';
  execSync(`go build -o bin/${outName} ./cmd/skill-scanner`, {
    cwd: scannerDir,
    stdio: 'inherit',
  });

  if (outName !== 'skill-scanner') {
    fs.copyFileSync(
      path.join(srcBinDir, outName),
      path.join(srcBinDir, 'skill-scanner'),
    );
  }

  console.log(`Compiled → scanner/bin/${outName}`);
} else {
  console.warn('Go not found — using pre-built binaries if available');
}

// ── 4. Copy scanner binaries into cli/bin/ ────────────────────────────────
if (fs.existsSync(srcBinDir) && fs.readdirSync(srcBinDir).length > 0) {
  const binaries = fs.readdirSync(srcBinDir);
  for (const name of binaries) {
    const src = path.join(srcBinDir, name);
    const dst = path.join(dstBinDir, name);
    fs.copyFileSync(src, dst);
    fs.chmodSync(dst, 0o755);
  }
  console.log(`Copied ${binaries.length} scanner binaries → cli/bin/`);
} else {
  console.warn('No scanner binaries found — scan command will not work');
}
