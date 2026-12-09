import type { Card } from './best';
export type Topic = {
  id: string; en: string; ar: string; kw_ar: string; den: string; dar: string; total: number; official: number; clean: number; with_ar: number;
  by_type: Record<string, number>; groups: { type: string; total: number; items: Card[] }[]; sources: [string, number][];
  works: Record<string, { name: string; n: number }>; related: string[];
};
export const GROUP_LABEL: Record<string, [string, string]> = {
  skill: ['Skills', 'السكلز (المهارات)'], mcp: ['MCP servers', 'سيرفرات MCP'], agent: ['Agents', 'الوكلاء'], prompt: ['Prompts', 'البرومبتات'],
  more: ['Commands, plugins and examples', 'أوامر وإضافات وأمثلة'],
};
export const GROUP_TYPE: Record<string, string> = { skill: 'skill', mcp: 'mcp', agent: 'agent', prompt: 'prompt' };
