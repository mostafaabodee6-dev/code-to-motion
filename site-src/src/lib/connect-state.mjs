// Versioned, bounded, data-only URL fragment. Never persist connection confirmations.
export const tools = ['claude-code','codex','cursor','copilot','claude','windsurf','cline','gemini-cli','other'];
export function validatePlan(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.v !== 1 || !tools.includes(value.tool)) throw Error('Invalid plan');
  const clean = {v:1,tool:value.tool};
  for (const key of ['frameworks','languages','requirements']) {
    if (typeof value[key] !== 'string' || value[key].length > 200 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value[key])) throw Error('Invalid summary');
    clean[key] = value[key];
  }
  if (!Array.isArray(value.skills) || value.skills.length > 3 || value.skills.some(id => typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(id))) throw Error('Invalid skills');
  clean.skills = [...new Set(value.skills)];
  return clean;
}
export function encodePlan(value) { return '#plan=' + encodeURIComponent(JSON.stringify(validatePlan(value))); }
export function decodePlan(fragment) {
  if (typeof fragment !== 'string' || fragment.length > 8000 || !fragment.startsWith('#plan=')) throw Error('Invalid shared plan');
  return validatePlan(JSON.parse(decodeURIComponent(fragment.slice(6))));
}
export const presets = {
  next:{frameworks:'Next.js, React',languages:'TypeScript',requirements:'testing accessibility deployment'},
  expo:{frameworks:'Expo, React Native',languages:'TypeScript',requirements:'mobile testing accessibility'},
  remotion:{frameworks:'Remotion, React',languages:'TypeScript',requirements:'video animation rendering'},
  design:{frameworks:'React, Tailwind',languages:'TypeScript',requirements:'design accessibility responsive UI'},
};
