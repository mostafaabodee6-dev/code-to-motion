// "I want to ..." goal pages: hand-picked real items per goal (sync/goals.json → hub/goals.json).
export type GoalItem = { id: string; n: string; d: string; a: string | 0; h: number; s: string; si: string; o: number; r: string; l: string; f: number; x: string[] };
export type Goal = { id: string; en: string; ar: string; den: string; dar: string; slots: { type: string; q: string; items: GoalItem[] }[] };
export const SLOT_LABEL: Record<string, [string, string, string, string]> = {
  skill: ['Skills', 'سكلز', 'Instructions the AI tool loads when the task needs them.', 'تعليمات تحمّلها أداة الذكاء الاصطناعي لما تحتاجها المهمة.'],
  mcp: ['MCP servers', 'سيرفرات MCP', 'Connect the AI tool to the app or service.', 'تربط أداة الذكاء الاصطناعي بالتطبيق أو الخدمة.'],
  prompt: ['Prompts', 'برومبتات', 'Copy, fill in the blanks, and send.', 'انسخ وعبّي الفراغات وأرسل.'],
  agent: ['Agents', 'وكلاء', 'Specialised sub-agents you add to your project.', 'وكلاء متخصصين تضيفهم لمشروعك.'],
  command: ['Commands', 'أوامر', 'Slash commands for repeat steps.', 'أوامر سلاش للخطوات المتكررة.'],
};
