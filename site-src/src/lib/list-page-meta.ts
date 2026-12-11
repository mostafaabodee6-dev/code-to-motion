/**
 * Title, meta description and H1 of the catalog list pages, with the figures
 * read from public/counts.json at build time (so they never go stale).
 * Pure functions so node --test can cover them.
 *
 * Initiative 3 of the traction plan rewrites one list page at a time:
 * /skills/ changed on 2026-11-08.
 */

export interface ListPageMeta {
  title: string;
  description: string;
  h1: string;
}

function formatCount(n: number): string {
  return n.toLocaleString('en-US');
}

export function skillsPageMeta(count: number | undefined): ListPageMeta {
  if (!count || !Number.isFinite(count) || count <= 0) {
    return {
      title: 'Claude Skills: Open-Source Skills for Claude Code',
      description:
        'Browse open-source Claude skills (SKILL.md folders) for Claude Code: development, document processing, security, marketing and more. See every file of a skill and install it with one npx command.',
      h1: 'Claude Skills',
    };
  }
  const n = formatCount(count);
  return {
    title: `Claude Skills: ${n} Open-Source Skills for Claude Code`,
    description: `Browse ${n} open-source Claude skills (SKILL.md folders) for Claude Code: development, document processing, security, marketing and more. See every file of a skill and install it with one npx command.`,
    h1: `${n} Claude Skills`,
  };
}

export interface HomePageMeta {
  title: string;
  description: string;
  /** SoftwareApplication JSON-LD description. */
  schemaDescription: string;
}

/**
 * Home page title/description with the catalog total (all Skilo hub items, hub.total).
 */
export function homePageMeta(total: number | undefined): HomePageMeta {
  if (!total || !Number.isFinite(total) || total < 10) {
    return {
      title: 'Skilo: Agents, Commands, Skills & MCP Integrations',
      description:
        'Browse and install pre-built components for Claude Code: AI agents, slash commands, skills, MCP integrations, hooks, and settings. Free, open-source CLI tool.',
      schemaDescription:
        'CLI tool and catalog of Claude Code components: agents, commands, skills, settings, hooks, and MCP integrations.',
    };
  }
  // Rounded down (to the thousand once the catalog is large) so the title does not change on every sync.
  const step = total >= 10000 ? 1000 : 10;
  const n = `${formatCount(Math.floor(total / step) * step)}+`;
  // Kept short: Google shows about 60 characters of a title and about 160 of a description.
  return {
    title: `Skilo | ${n} سكل وبرومبت وسيرفر MCP بالعربي`,
    description: `فهرس مجاني فيه ${n} سكل وبرومبت وإيجنت وسيرفر MCP لـ Claude وCursor وCodex وGemini، لكل عنصر مصدره وترخيصه وفحص أمان. Free AI skills and MCP catalog.`,
    schemaDescription: `Free catalog of ${n} AI skills, prompts, agents and MCP servers for Claude, Cursor, Codex and Gemini, each with its source, license and a security scan.`,
  };
}
