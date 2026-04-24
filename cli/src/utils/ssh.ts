import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';
import { fileExists } from './file';

function getSSHDir(): string {
  const val = process.env.AI_SKILLS_TEST;
  const home =
    val && (path.isAbsolute(val) || val.includes(path.sep))
      ? val
      : val
        ? path.join(os.tmpdir(), 'ai-skills-test')
        : os.homedir();
  return path.join(home, '.ssh');
}
const PRIVATE_KEY_NAMES = ['id_rsa', 'id_ed25519', 'id_ecdsa'];

function isPrivateKeyFile(filename: string): boolean {
  if (filename.endsWith('.pub')) return false;
  return (
    PRIVATE_KEY_NAMES.includes(filename) ||
    (filename.startsWith('id_') && !filename.endsWith('.pub'))
  );
}

/** Check if SSH keys exist in ~/.ssh */
export async function hasSSHKeyFiles(): Promise<boolean> {
  const sshDir = getSSHDir();
  if (!(await fileExists(sshDir))) return false;
  const { readdir } = await import('fs/promises');
  const files = await readdir(sshDir);
  return files.some((f) => isPrivateKeyFile(f));
}

/** Check if keys are loaded in ssh-agent (ssh-add -l) */
export function hasKeysInAgent(): boolean {
  try {
    execSync('ssh-add -l', { stdio: 'pipe', encoding: 'utf-8' });
    return true;
  } catch {
    return false;
  }
}

/** Check ~/.ssh is 700 and key files are 600 (Unix only) */
export async function checkSSHPermissions(): Promise<{ ok: boolean; message?: string }> {
  if (process.platform === 'win32') return { ok: true };

  try {
    const { stat } = await import('fs/promises');
    const sshDir = getSSHDir();
    const sshStat = await stat(sshDir);
    const dirMode = sshStat.mode & 0o777;
    if (dirMode !== 0o700 && dirMode !== 0o750) {
      return {
        ok: false,
        message: `~/.ssh should be 700 (current: ${dirMode.toString(8)})`,
      };
    }

    const files = await (await import('fs/promises')).readdir(sshDir);
    for (const f of files) {
      if (!isPrivateKeyFile(f)) continue;
      const keyPath = path.join(sshDir, f);
      const keyStat = await stat(keyPath);
      if (!keyStat.isFile()) continue;
      const fileMode = keyStat.mode & 0o777;
      if (fileMode !== 0o600 && fileMode !== 0o400) {
        return {
          ok: false,
          message: `${f} should be 600 (current: ${fileMode.toString(8)})`,
        };
      }
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

/** Test SSH connectivity to a host (e.g. github.com, gitlab.com). Exit 1 = success (GitHub/GitLab deny shell) */
export function testSSHConnection(host: string): { ok: boolean; message?: string } {
  try {
    execSync(`ssh -o BatchMode=yes -o ConnectTimeout=5 -o StrictHostKeyChecking=accept-new -T git@${host}`, {
      stdio: 'pipe',
      encoding: 'utf-8',
    });
    return { ok: true };
  } catch (err: unknown) {
    const code = (err as { status?: number })?.status;
    if (code === 1) return { ok: true };
    return {
      ok: false,
      message: `Cannot connect to ${host}: ${(err as Error)?.message ?? 'connection failed'}`,
    };
  }
}

/** Extract host from SSH URL (e.g. git@github.com:user/repo -> github.com) */
export function extractSSHHost(url: string): string | null {
  const m = url.match(/^git@([^:]+):/);
  return m?.[1] ?? null;
}

/** Full SSH detection: keys exist, loaded in agent, permissions ok */
export async function detectSSHKey(): Promise<boolean> {
  if (!(await hasSSHKeyFiles())) return false;
  if (!hasKeysInAgent()) return false;
  const perm = await checkSSHPermissions();
  return perm.ok;
}
