import type { BotSettings, BotSkillEntry } from '@miolo/contracts';

export function panelBotSkillsSummary(values: BotSettings, catalog: BotSkillEntry[] | null, sharedCount: number | null): string | undefined {
  const isInherited = values.inherit.includes('skills');

  if (catalog) {
    const on = catalog.filter((skill) => (skill.source === 'computer'
      ? isInherited && (values.sharedSkills === null || values.sharedSkills.includes(skill.name))
      : skill.isActive && (skill.source === 'miolo' || !values.offSkills.includes(skill.name))));

    return `${on.length} on`;
  }

  if (sharedCount === null) {
    return undefined;
  }

  return `${isInherited ? values.sharedSkills?.length ?? sharedCount : 0} shared`;
}
