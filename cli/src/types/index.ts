export interface SkillManifest {
  name: string;
  description: string;
  version: string;
  author: string;
  agents: string[];
  tags: string[];
  repository: string;
  homepage?: string;
  license?: string;
}

export interface Skill {
  manifest: SkillManifest;
  source: SkillSource;
  localPath?: string;
}

export interface SkillSource {
  type: 'registry' | 'github' | 'npm' | 'local' | 'ssh' | 'bitbucket' | 'gitlab';
  url: string;
  path?: string;
  token?: string;
}

export interface RegistryIndex {
  skills: SkillManifest[];
  updatedAt: string;
  version: string;
}

export interface AgentConfig {
  name: string;
  displayName?: string;
  skillFolder: string;
  globalFolder?: string;
  detected: boolean;
  supported: boolean;
}

export interface Config {
  registryUrl: string;
  sources: SkillSource[];
  targets: string[];
  cacheDir: string;
}

export interface SkillScanDimensions {
  E: number;
  I: number;
  D: number;
  P: number;
  S: number;
  T: number;
}

export interface SkillScanAuditTrail {
  scannedAt: string;
  scannerVersion: string;
  signatureVerified: boolean;
}

export interface SkillReport {
  skill_id: string;
  risk_score: number;
  risk_level: 'MINIMAL' | 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  action: 'ALLOW' | 'WARN' | 'BLOCK';
  instant_block_trigger: string | null;
  lethal_trifecta_active: boolean;
  dimensions: SkillScanDimensions;
  domains: string[];
  issues: Record<string, string[]>;
  audit_trail: SkillScanAuditTrail;
}

export type InputParser = (input: string) => SkillSource | null;
export type SkillFetcher = (source: SkillSource) => Promise<Skill>;
export type SkillInstaller = (skill: Skill, targets: string[]) => Promise<void>;
export type RegistrySearcher = (query: string) => Promise<SkillManifest[]>;

export interface CLICommand {
  name: string;
  description: string;
  action: (...args: any[]) => Promise<void>;
  options?: CommandOption[];
}

export interface CommandOption {
  flags: string;
  description: string;
  default?: string | boolean;
}
