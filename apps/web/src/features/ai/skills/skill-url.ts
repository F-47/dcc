export function skillPageUrl(skillId: string, projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/skills/${skillId}` : `/ai/skills/${skillId}`;
}
