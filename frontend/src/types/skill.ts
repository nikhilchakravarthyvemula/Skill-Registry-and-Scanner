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

export interface RegistryIndex {
  skills: SkillManifest[];
  updatedAt: string;
  version: string;
}
