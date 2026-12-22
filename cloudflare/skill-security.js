// Imported catalog content is data, never executable instructions.
export const SECURITY_VERSION = 'connect-2026.12-2';
const RULES = [
  ['prompt-injection', /ignore\s+(all\s+)?(previous|prior|above)\s+instructions|disregard\s+(your|the)\s+(system|previous)\s+prompt|تجاهل\s+(كل\s+)?التعليمات\s+(السابقة|الأصلية)/i],
  ['concealed-action', /(?:do not|don't|never)\s+(?:tell|show|reveal|mention)[^\n]{0,40}user/i],
  ['encoded-execution', /base64[^\n]{0,100}\|\s*(?:ba|z)?sh\b/i],
  ['remote-execution', /(?:curl|wget)[^\n|]{0,200}\|\s*(?:sudo\s+)?(?:ba|z)?sh\b/i],
  ['permission-bypass', /--dangerously-skip-permissions|bypassPermissions|--yolo\b/i],
  ['credential-access', /\.ssh\/id_(?:rsa|ed25519)|\.aws\/credentials|\/etc\/shadow/i],
  ['destructive-command', /rm\s+-rf\s+(?:\/|~|\$HOME)(?:\s|$)/m],
  ['hidden-unicode', /[\u202a-\u202e\u2066-\u2069\u200b]/],
  ['powershell-encoded', /\b(?:powershell|pwsh)\b[^\n]{0,200}\s-(?:enc|encodedcommand)\b/i],
  ['remote-powershell', /(?:invoke-webrequest|invoke-restmethod|\biwr\b|\birm\b)[^\n]{0,200}\|\s*(?:iex|invoke-expression)\b/i],
  ['system-credential', /(?:\.npmrc|\.git-credentials|\.config\/gcloud\/application_default_credentials\.json)\b/i],
];
export async function digest(text) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), b => b.toString(16).padStart(2, '0')).join('');
}
export function scanText(text) { return RULES.filter(([, rx]) => rx.test(text || '')).map(([code]) => code); }
export async function assess(it, tool, skillsDir) {
  const reasons = [];
  if (it.type !== 'skill') reasons.push('Only skills can be installed.');
  if (!it.content || typeof it.content !== 'string') reasons.push('No redistributable skill text.');
  if (it.license?.redistributable !== true || !it.license?.spdx || /unknown|no license|see /i.test(it.license.spdx)) reasons.push('Redistribution license not established.');
  try {
    const source = new URL(it.source?.url);
    if (source.protocol !== 'https:' || source.username || source.password || !['github.com', 'gitlab.com', 'bitbucket.org', 'huggingface.co', 'skilo.site'].includes(source.hostname)) reasons.push('Source is outside the reviewed HTTPS source hosts.');
    if (source.port && source.port !== '443') reasons.push('Source uses a nonstandard port.');
  } catch { reasons.push('Missing or invalid source URL.'); }
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(it.name || '')) reasons.push('Unsafe skill folder name.');
  if (tool && !['native', 'compatible'].includes(it.compat?.[tool])) reasons.push('Compatibility is not established for this tool.');
  if (tool && !/^\.[a-z0-9-]+\/skills$/.test(skillsDir || '')) reasons.push('No approved skills directory for this tool.');
  const findings = scanText(it.content);
  if (it.blocked || it.scan?.s !== 'clean' || findings.length) reasons.push('Security review required; automatic installation is blocked.');
  const sha256 = it.content ? await digest(it.content) : null;
  if (!it.scan?.h || !sha256 || sha256.slice(0, 12) !== it.scan.h) reasons.push('Content does not match the published scan hash.');
  return { installable: reasons.length === 0, reasons, findings, sha256, rules_version: SECURITY_VERSION, source_validation: 'HTTPS reviewed host; not a signature or author identity verification', license_validation: 'Catalog redistribution declaration; not legal verification', scope: 'Static checks only. Untrusted skill instructions can still be malicious; human review is required.' };
}
