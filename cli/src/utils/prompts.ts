import { multiselect, isCancel } from '@clack/prompts';
import type { AgentConfig } from '../types';
import { getAgentSkillFolder } from '../config';

export interface AgentChoice {
  value: string;
  label: string;
  hint?: string;
}

/**
 * Build choices for agent selection, showing display name and install path.
 */
export function buildAgentChoices(
  agents: AgentConfig[],
  useGlobal: boolean = false
): AgentChoice[] {
  return agents.map((agent) => {
    const folder = getAgentSkillFolder(agent.name, useGlobal);
    const displayName = agent.displayName ?? agent.name;
    const label = agent.detected ? `${displayName} (detected)` : displayName;
    return {
      value: agent.name,
      label,
      hint: folder ? folder : undefined,
    };
  });
}

/**
 * Interactive prompt to select which agents to install skills to.
 * Returns array of selected agent names, or null if cancelled.
 */
export async function selectAgents(
  agents: AgentConfig[],
  options: { useGlobal?: boolean; message?: string } = {}
): Promise<string[] | null> {
  const { useGlobal = false, message = 'Select agents to install to:' } = options;

  if (agents.length === 0) {
    return [];
  }

  const optionsList = buildAgentChoices(agents, useGlobal);
  const initialValues = agents.filter((a) => a.detected).map((a) => a.name);

  const selected = await multiselect({
    message,
    options: optionsList,
    initialValues: initialValues.length > 0 ? initialValues : undefined,
    required: false,
  });

  if (isCancel(selected)) {
    return null;
  }

  return Array.isArray(selected) ? selected : [];
}

/**
 * Interactive prompt to select which skills to remove.
 * Returns array of selected skill names, or null if cancelled.
 */
export async function selectSkills(
  skills: { manifest: { name: string; description?: string; version?: string } }[],
  options: { message?: string } = {}
): Promise<string[] | null> {
  const { message = 'Select skills to remove:' } = options;

  if (skills.length === 0) {
    return [];
  }

  const optionsList = skills.map((skill) => ({
    value: skill.manifest.name,
    label: skill.manifest.name,
    hint: (skill.manifest.description?.slice(0, 40) ?? '') + (skill.manifest.description && skill.manifest.description.length > 40 ? '...' : '') || skill.manifest.version || undefined,
  }));

  const selected = await multiselect({
    message,
    options: optionsList,
    required: true,
  });

  if (isCancel(selected)) {
    return null;
  }

  return Array.isArray(selected) ? selected : [];
}

