# Skilo — source report

Checked 125/125 · with items 119 · metadata/link only 3 · only duplicates 1 · nothing eligible 0 · failed (last good data kept) 1

Generated from the sync of 2026-12-02 (UTC). Total indexed items: **26,516** (31,444 before removing duplicates). Live version: https://skilo.site/sources/ (one page per source).

Columns: found = candidate files the adapters looked at · indexed = items on Skilo · content = items whose own license lets Skilo show the text (the rest are description + link) · dup = same item already listed from another source · excl = skipped (reasons on the source page) · review = waiting in the admin review queue.

| ID | Source | Publisher | Class | Policy | Repository | License (repo) | Status | Found | Indexed | Content | Dup | Excl | Review | Types | Last success | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 00 | Skilo Originals | Skilo (Abdulrahman Mostafa) |  |  | mostafaabodee6-dev/code-to-motion | Skilo Original | ok | 57 | 57 | 57 | 0 | 0 | 0 | prompt 29, skill 20, agent 8 | 2026-12-01 |  |
| 01 | Anthropic Skills | Anthropic |  |  | anthropics/skills | No root license | ok | 20 | 20 | 18 | 0 | 0 | 2 | skill 20 | 2026-12-01 |  |
| 02 | OpenAI Skills | OpenAI |  |  | openai/skills | No root license | ok | 44 | 44 | 36 | 0 | 0 | 10 | skill 44 | 2026-12-01 |  |
| 03 | Agent Skills (specification) | Agent Skills project |  |  | agentskills/agentskills | Apache-2.0 | ok | 0 | 0 | 0 | 0 | 0 | 0 |  | 2026-12-01 | The SKILL.md open standard and its list of supporting tools; used for compatibility, not as a component source. Reference source (compatibility/docs), no components. |
| 04 | Vercel Skills (CLI) | Vercel |  |  | vercel-labs/skills | MIT | ok | 5 | 4 | 4 | 1 | 0 | 0 | skill 4 | 2026-12-01 | Also provides the cross-tool installer (npx skills add) and each tool's skills folder. Reference source (compatibility/docs), no components. |
| 05 | GitHub Awesome Copilot | GitHub | OFFICIAL_VENDOR | FULL_IMPORT | github/awesome-copilot | MIT | ok | 487 | 912 | 912 | 0 | 0 | 7 | skill 487, agent 228, instruction 197 | 2026-12-02 |  |
| 06 | Model Context Protocol servers | Model Context Protocol |  |  | modelcontextprotocol/servers | MIT | ok | 7 | 7 | 7 | 0 | 0 | 0 | mcp 7 | 2026-12-01 |  |
| 07 | Google Gemini CLI | Google |  |  | google-gemini/gemini-cli | Apache-2.0 | ok | 4 | 4 | 4 | 0 | 0 | 1 | skill 4 | 2026-12-01 | Its SKILL.md files sit in .gemini/skills and help develop Gemini CLI itself; they are excluded as internal. |
| 08 | Claude Plugins Official | Anthropic |  |  | anthropics/claude-plugins-official | Apache-2.0 | ok | 200 | 198 | 174 | 2 | 0 | 3 | skill 60, plugin 57, agent 48, command 33 | 2026-12-01 |  |
| 09 | AI Templates | Daniel Avila (davila7) |  |  | davila7/claude-code-templates | MIT | ok | 2119 | 2106 | 0 | 13 | 0 | 27 | skill 990, agent 424, command 288, mcp 173, setting 88, hook 65, mod 51, loop 18, plugin 8, template 1 | 2026-12-01 | Already the base catalog of Skilo (components.json); linked to its existing pages. |
| 10 | Vercel Agent Skills | Vercel |  |  | vercel-labs/agent-skills | No root license | ok | 9 | 9 | 0 | 0 | 0 | 9 | skill 9 | 2026-12-01 |  |
| 100 | Zapier MCP | Zapier | OFFICIAL_VENDOR | FULL_IMPORT | zapier/mcp | MIT | ok | 8 | 7 | 7 | 0 | 1 | 0 | skill 4, mcp 1, plugin 1, power 1 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 101 | Make Skills | Make (Celonis) | OFFICIAL_VENDOR | FULL_IMPORT | integromat/make-skills | MIT | ok | 57 | 8 | 8 | 49 | 0 | 0 | skill 7, plugin 1 | 2026-12-02 |  |
| 102 | Shopify Plugins | Shopify | OFFICIAL_MARKETPLACE | FULL_IMPORT | Shopify/shopify-plugins | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | plugin 1 | 2026-12-02 |  |
| 103 | Atlassian MCP Server | Atlassian | OFFICIAL_VENDOR | FULL_IMPORT | atlassian/atlassian-mcp-server | Apache-2.0 | ok | 23 | 22 | 22 | 0 | 1 | 0 | skill 21, mcp 1 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 104 | Sentry Toolkit (Sentry MCP) | Sentry | OFFICIAL_VENDOR | FULL_IMPORT | getsentry/toolkit | Apache-2.0 | ok | 11 | 2 | 2 | 0 | 9 | 2 | mcp 1, skill 1 | 2026-12-02 | Excluded — outside the published folders: 9 |
| 105 | Taskade MCP | Taskade | OFFICIAL_VENDOR | FULL_IMPORT | taskade/mcp | MIT | ok | 31 | 16 | 16 | 14 | 1 | 0 | skill 14, mcp 1, plugin 1 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 106 | HashiCorp Agent Skills | HashiCorp | OFFICIAL_VENDOR | FULL_IMPORT | hashicorp/agent-skills | MPL-2.0 | ok | 22 | 22 | 0 | 0 | 0 | 0 | skill 20, plugin 2 | 2026-12-02 | MPL-2.0 (file-level copyleft): skills are linked, not copied. |
| 107 | MongoDB Agent Skills | MongoDB | OFFICIAL_VENDOR | FULL_IMPORT | mongodb/agent-skills | Apache-2.0 | ok | 27 | 12 | 12 | 15 | 0 | 1 | skill 10, plugin 2 | 2026-12-02 |  |
| 108 | Elastic Agent Skills | Elastic | OFFICIAL_VENDOR | FULL_IMPORT | elastic/agent-skills | Apache-2.0 | ok | 69 | 37 | 37 | 32 | 0 | 2 | skill 32, plugin 5 | 2026-12-02 | Elastic marks parts of this as a technical preview; behaviour may change. |
| 109 | Qt Agent Skills | The Qt Company | OFFICIAL_VENDOR | FULL_IMPORT | TheQtCompanyRnD/agent-skills | BSD | ok | 17 | 16 | 16 | 0 | 1 | 0 | skill 14, agent 2 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 11 | Awesome Agent Skills | philipbankier |  |  | philipbankier/awesome-agent-skills | CC0-1.0 | ok | 70 | 63 | 0 | 7 | 0 | 8 | skill 63 | 2026-12-01 |  |
| 110 | WordPress Agent Skills | WordPress | OFFICIAL_VENDOR | FULL_IMPORT | WordPress/agent-skills | GPL-2.0-or-later | ok | 20 | 20 | 0 | 0 | 0 | 0 | skill 20 | 2026-12-02 | GPL-2.0-or-later: skills are linked, not copied. |
| 111 | Laravel Agent Skills | Laravel | OFFICIAL_VENDOR | FULL_IMPORT | laravel/agent-skills | No root license | ok | 8 | 8 | 0 | 0 | 0 | 8 | plugin 4, skill 3, agent 1 | 2026-12-02 |  |
| 112 | Prisma Skills | Prisma | OFFICIAL_VENDOR | FULL_IMPORT | prisma/skills | MIT | ok | 11 | 11 | 11 | 0 | 0 | 0 | skill 11 | 2026-12-02 |  |
| 113 | JetBrains Skills Catalog | JetBrains | OFFICIAL_COMMUNITY_INDEX | FULL_IMPORT | JetBrains/skills | No root license | ok | 130 | 130 | 49 | 0 | 0 | 82 | skill 130 | 2026-12-02 | A catalog: each skill keeps its own license file and upstream. |
| 114 | JetBrains Junie Guidelines | JetBrains | OFFICIAL_VENDOR | FULL_IMPORT | JetBrains/junie-guidelines | No root license | ok | 5 | 5 | 0 | 0 | 0 | 5 | instruction 5 | 2026-12-02 | Guidelines are rules for Junie (.junie/guidelines.md), not skills. No license file: linked, not copied. |
| 115 | Kiro Powers | Kiro (AWS) | OFFICIAL_MARKETPLACE | FULL_IMPORT | kirodotdev/powers | No root license | ok | 33 | 33 | 0 | 0 | 0 | 33 | power 27, skill 6 | 2026-12-02 | Powers are Kiro bundles (POWER.md + MCP + steering), kept as their own type, not turned into skills. |
| 116 | Microsoft Learn MCP & Agent Skills | Microsoft | OFFICIAL_VENDOR | FULL_IMPORT | MicrosoftDocs/mcp | CC-BY-4.0 | ok | 6 | 5 | 5 | 0 | 1 | 0 | skill 4, mcp 1 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 117 | OpenClaw | OpenClaw | OFFICIAL_VENDOR | FULL_IMPORT | openclaw/openclaw | MIT | ok | 138 | 53 | 53 | 0 | 85 | 2 | skill 52, tool 1 | 2026-12-02 | Only the skills shipped in skills/ are taken; the app and community add-ons are not imported. Excluded — outside the published folders: 85 |
| 118 | Hermes Agent | Nous Research | OFFICIAL_VENDOR | FULL_IMPORT | NousResearch/hermes-agent | MIT | ok | 186 | 186 | 186 | 0 | 0 | 12 | skill 185, tool 1 | 2026-12-02 |  |
| 119 | Agent Skill Exchange | Agent Skill Exchange | DISCOVERY_INDEX | METADATA_ONLY | agentskillexchange/skills | MIT | ok | 3329 | 3325 | 0 | 0 | 4 | 3 | skill 3325 | 2026-12-02 | A discovery index of generated wrapper skills about upstream projects. Imported as metadata with links; each entry keeps its upstream. Not counted as indexable pages. Excluded — outside the published folders: 4 |
| 12 | Awesome Coding Agent Skills | Abdalkaderdev |  |  | Abdalkaderdev/awesome-coding-agent-skills | MIT | ok | 292 | 268 | 0 | 24 | 0 | 5 | skill 268 | 2026-12-01 |  |
| 120 | Arab Agent Skills | Arab Agent Skills | COMMUNITY_CURATED | FULL_IMPORT | ArabAgentSkills/Skills | MIT | ok | 22 | 22 | 22 | 0 | 0 | 0 | skill 22 | 2026-12-02 |  |
| 121 | Hurmoz Arabic Agent Skills | Moshe-ship | COMMUNITY_CURATED | FULL_IMPORT | Moshe-ship/hurmoz | MIT | ok | 63 | 63 | 63 | 0 | 0 | 1 | skill 63 | 2026-12-02 |  |
| 122 | Prompt Stash | Ziad Tarek | COMMUNITY_CURATED | FULL_IMPORT | Ziadtareks/prompt-stash | MIT | ok | 37 | 36 | 36 | 0 | 1 | 0 | prompt 36 | 2026-12-02 | Excluded — index page: 1 |
| 123 | Enterprise AI Prompts | m0shaban | COMMUNITY_CURATED | FULL_IMPORT | m0shaban/enterprise-ai-prompts | MIT | ok | 13 | 13 | 13 | 0 | 0 | 0 | prompt 13 | 2026-12-02 |  |
| 124 | Arabic Writing Skill | a-khalid | COMMUNITY_CURATED | FULL_IMPORT | a-khalid/arabic-writing-skill | MIT | ok | 2 | 1 | 1 | 0 | 1 | 0 | skill 1 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 125 | Arabic AI Atlas | h9-tec | DISCOVERY_INDEX | FULL_IMPORT | h9-tec/arabic-ai-atlas | MIT | ok | 7 | 6 | 6 | 0 | 1 | 0 | skill 5, tool 1 | 2026-12-02 | An atlas of Arabic AI models; its own skills and plugin are imported, the listed models are not counted as items. Excluded — contributor-only (hidden folder): 1 |
| 13 | Agentic Awesome Skills | nwlynch |  |  | nwlynch/awesome-skills | MIT | ok | 6207 | 1962 | 1589 | 4245 | 0 | 9 | skill 1962 | 2026-12-01 |  Per-skill `source:` field decides reuse: original/community content is CC BY 4.0; third-party skills are copied only when the field names MIT/Apache, else linked. |
| 14 | Awesome Claude Skills | Composio |  |  | ComposioHQ/awesome-claude-skills | No root license | ok | 864 | 858 | 4 | 6 | 0 | 850 | skill 858 | 2026-12-01 |  |
| 15 | Superpowers | Jesse Vincent (obra) |  |  | obra/superpowers | MIT | ok | 15 | 15 | 15 | 0 | 0 | 0 | skill 15 | 2026-12-01 |  |
| 16 | UI UX Pro Max | nextlevelbuilder |  |  | nextlevelbuilder/ui-ux-pro-max-skill | MIT | ok | 13 | 7 | 7 | 6 | 0 | 0 | skill 7 | 2026-12-01 |  |
| 17 | Everything Claude Code | affaan-m |  |  | affaan-m/everything-claude-code | MIT | ok | 1782 | 1613 | 1613 | 169 | 0 | 27 | skill 944, command 391, agent 278 | 2026-12-01 |  |
| 18 | Prompts Chat | Fatih Kadir Akın (f) |  |  | f/awesome-chatgpt-prompts | MIT | ok | 3259 | 3250 | 3250 | 9 | 0 | 10 | prompt 3250 | 2026-12-01 |  |
| 19 | Prompt Engineering Guide | DAIR.AI |  |  | dair-ai/Prompt-Engineering-Guide | MIT | ok | 0 | 0 | 0 | 0 | 0 | 0 |  | 2026-12-01 | A guide, not components: linked from Documentation. Reference source (compatibility/docs), no components. |
| 20 | Fabric | Daniel Miessler |  |  | danielmiessler/fabric | MIT | ok | 267 | 265 | 265 | 2 | 0 | 0 | prompt 265 | 2026-12-01 |  |
| 21 | Anthropic Cookbook | Anthropic |  |  | anthropics/anthropic-cookbook | MIT | ok | 3 | 3 | 3 | 0 | 0 | 0 | skill 3 | 2026-12-01 |  |
| 22 | OpenAI Cookbook | OpenAI |  |  | openai/openai-cookbook | MIT | ok | 2 | 2 | 2 | 0 | 0 | 0 | skill 2 | 2026-12-01 |  |
| 23 | MCP Registry | Model Context Protocol |  |  | modelcontextprotocol/registry |  | error | 1833 | 1833 | 0 | 0 | 0 | 7 | mcp 1833 | — | Error: RuntimeError: MCP Registry API unavailable (URLError) |
| 24 | Glama / Awesome MCP Servers | punkpeye / Glama |  |  | punkpeye/awesome-mcp-servers | MIT | ok | 5045 | 4991 | 0 | 54 | 0 | 3 | mcp 4991 | 2026-12-01 |  |
| 25 | n8n | n8n |  |  | n8n-io/n8n | Sustainable-Use | ok | 0 | 0 | 0 | 0 | 0 | 0 |  | 2026-12-01 | Sustainable Use License: no workflows are copied. Its .agents/skills are internal to the n8n repo. Linked to n8n.io/workflows. Reference source (compatibility/docs), no components. |
| 26 | CrewAI examples | CrewAI |  |  | crewAIInc/crewAI-examples | No root license | ok | 22 | 22 | 0 | 0 | 0 | 0 | workflow 22 | 2026-12-01 | No license file in the repo: indexed with links only, nothing copied. |
| 27 | Dify | LangGenius (Dify) |  |  | langgenius/dify | Dify-Open-Source | ok | 0 | 0 | 0 | 0 | 0 | 0 |  | 2026-12-01 | Modified Apache license and app platform code; its .agents/skills are internal. Linked only. Reference source (compatibility/docs), no components. |
| 28 | Flowise | FlowiseAI |  |  | FlowiseAI/Flowise | Apache-2.0 | ok | 64 | 64 | 64 | 0 | 0 | 1 | workflow 51, tool 13 | 2026-12-01 |  |
| 29 | NVIDIA Skills | NVIDIA |  |  | NVIDIA/skills | No root license | ok | 669 | 639 | 162 | 30 | 0 | 477 | skill 626, plugin 6, agent 5, command 2 | 2026-12-01 |  |
| 30 | Hugging Face Skills | Hugging Face |  |  | huggingface/skills | Apache-2.0 | ok | 21 | 20 | 20 | 0 | 1 | 1 | skill 20 | 2026-12-01 | Excluded — contributor-only (hidden folder): 1 |
| 31 | Google Skills | Google |  |  | google/skills | Apache-2.0 | ok | 232 | 225 | 225 | 7 | 0 | 4 | skill 222, plugin 3 | 2026-12-01 |  |
| 32 | Cloudflare Skills | Cloudflare |  |  | cloudflare/skills | Apache-2.0 | ok | 25 | 24 | 24 | 0 | 1 | 0 | skill 24 | 2026-12-01 | Excluded — contributor-only (hidden folder): 1 |
| 33 | Remotion Skills | Remotion |  |  | remotion-dev/skills | No root license | ok | 14 | 14 | 0 | 0 | 0 | 14 | skill 14 | 2026-12-01 | No license file in this repository; Remotion's own license applies. Skills are indexed and linked, not copied. |
| 34 | Expo Skills | Expo |  |  | expo/skills | MIT | ok | 28 | 27 | 27 | 0 | 1 | 0 | skill 25, plugin 2 | 2026-12-01 | Excluded — contributor-only (hidden folder): 1 |
| 35 | Supabase Agent Skills | Supabase |  |  | supabase/agent-skills | MIT | ok | 2 | 2 | 2 | 0 | 0 | 0 | skill 2 | 2026-12-01 |  |
| 36 | Microsoft Skills | Microsoft |  |  | microsoft/skills | MIT | ok | 231 | 229 | 229 | 0 | 13 | 0 | skill 202, plugin 16, agent 6, prompt 5 | 2026-12-01 | Microsoft publishes its plugins under .github/plugins/. Excluded — outside the published folders: 13 |
| 37 | Stripe AI | Stripe |  |  | stripe/ai | MIT | ok | 83 | 11 | 11 | 0 | 72 | 2 | skill 11 | 2026-12-01 | Same repository as source 74 (stripe/agent-toolkit now serves it). Skills are imported once, here; provider copies are skipped. Excluded — outside the published folders: 72 |
| 38 | NVIDIA NeMo Agent Toolkit Examples | NVIDIA |  |  | NVIDIA/NeMo-Agent-Toolkit-Examples | Apache-2.0 | ok | 12 | 11 | 11 | 0 | 1 | 3 | example 11 | 2026-12-01 | Excluded — contributor-only (hidden folder): 1 |
| 39 | Microsoft Agent Framework | Microsoft |  |  | microsoft/agent-framework | MIT | ok | 105 | 63 | 63 | 0 | 42 | 1 | example 60, skill 2, tool 1 | 2026-12-01 | Excluded — moved page (points elsewhere): 5; outside the published folders: 37 |
| 40 | Microsoft Agent Framework Samples | Microsoft |  |  | microsoft/agent-framework-samples | MIT | ok | 16 | 16 | 16 | 0 | 0 | 0 | example 16 | 2026-12-01 |  |
| 41 | Microsoft AI Agents for Beginners | Microsoft |  |  | microsoft/ai-agents-for-beginners | MIT | ok | 19 | 19 | 19 | 0 | 0 | 2 | tutorial 19 | 2026-12-01 |  |
| 42 | Microsoft Semantic Kernel | Microsoft |  |  | microsoft/semantic-kernel | MIT | ok | 71 | 71 | 71 | 0 | 0 | 0 | example 70, tool 1 | 2026-12-01 |  |
| 43 | Google ADK Samples | Google |  |  | google/adk-samples | Apache-2.0 | ok | 57 | 31 | 31 | 0 | 26 | 6 | example 29, skill 2 | 2026-12-01 | Excluded — outside the published folders: 26 |
| 44 | OpenAI Agents SDK | OpenAI |  |  | openai/openai-agents-python | MIT | ok | 27 | 27 | 27 | 0 | 0 | 1 | example 26, tool 1 | 2026-12-01 |  |
| 45 | Hugging Face smolagents | Hugging Face |  |  | huggingface/smolagents | Apache-2.0 | ok | 5 | 5 | 5 | 0 | 0 | 0 | example 4, tool 1 | 2026-12-01 |  |
| 46 | AWS Strands Agents | Strands Agents (AWS) |  |  | strands-agents/sdk-python | No root license | ok | 5 | 4 | 3 | 0 | 1 | 1 | example 3, tool 1 | 2026-12-01 | Excluded — outside the published folders: 1 |
| 47 | Amazon Bedrock Samples | AWS |  |  | aws-samples/amazon-bedrock-samples | MIT | ok | 71 | 71 | 71 | 0 | 0 | 0 | example 65, skill 6 | 2026-12-01 |  |
| 48 | IBM BeeAI Framework | IBM / Linux Foundation (BeeAI) |  |  | i-am-bee/beeai-framework | Apache-2.0 | ok | 3 | 3 | 3 | 0 | 0 | 0 | example 2, tool 1 | 2026-12-01 |  |
| 49 | LangGraph | LangChain |  |  | langchain-ai/langgraph | MIT | ok | 2 | 2 | 2 | 0 | 0 | 0 | tool 1, example 1 | 2026-12-01 |  |
| 50 | LlamaIndex | LlamaIndex |  |  | run-llama/llama_index | MIT | ok | 67 | 67 | 67 | 0 | 0 | 5 | tool 67 | 2026-12-01 |  |
| 51 | Agno | Agno |  |  | agno-agi/agno | Apache-2.0 | ok | 319 | 319 | 319 | 0 | 0 | 3 | example 318, tool 1 | 2026-12-01 |  |
| 52 | Haystack | deepset |  |  | deepset-ai/haystack | Apache-2.0 | ok | 1 | 1 | 1 | 0 | 0 | 0 | tool 1 | 2026-12-01 | Haystack's examples live in deepset-ai/haystack-cookbook (not in the source list); only the framework entry is indexed. |
| 53 | Pydantic AI | Pydantic |  |  | pydantic/pydantic-ai | MIT | ok | 4 | 4 | 4 | 0 | 0 | 0 | example 3, tool 1 | 2026-12-01 |  |
| 54 | Microsoft AutoGen | Microsoft |  |  | microsoft/autogen | CC-BY-4.0 | ok | 19 | 19 | 19 | 0 | 0 | 1 | example 18, tool 1 | 2026-12-01 |  |
| 55 | Impeccable | Paul Bakaus |  |  | pbakaus/impeccable | Apache-2.0 | ok | 44 | 7 | 7 | 0 | 37 | 0 | agent 5, skill 1, plugin 1 | 2026-12-01 | Excluded — outside the published folders: 37 |
| 56 | Remotion | Remotion |  |  | remotion-dev/remotion | Remotion-License | ok | 84 | 9 | 0 | 6 | 69 | 0 | skill 8, tool 1 | 2026-12-01 | Remotion License (source-available; companies above a size need a license). Indexed and linked only. Excluded — outside the published folders: 69 |
| 57 | Motion Canvas | Motion Canvas |  |  | motion-canvas/motion-canvas | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | tool 1 | 2026-12-01 |  |
| 58 | Manim (Community) | Manim Community |  |  | ManimCommunity/manim | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | tool 1 | 2026-12-01 |  |
| 59 | Adobe GitHub organization (MCP samples) | Adobe | OFFICIAL_VENDOR | FULL_IMPORT | adobe/generator-app-remote-mcp-server-generic | Apache-2.0 | ok | 1 | 1 | 1 | 0 | 0 | 0 | template 1 | 2026-12-02 | From the Adobe organization only its MCP server template is taken here. adobe/skills is source 95 (not repeated under 59). |
| 60 | Blender MCP | Siddharth Ahuja |  |  | ahujasid/blender-mcp | GPL-3.0 | duplicate | 1 | 0 | 0 | 1 | 0 | 0 |  | 2026-12-01 | GPL-3.0 from v2.4.0 (earlier versions MIT): indexed and linked only. Its only entry is already listed from another source (kept once, both sources recorded). |
| 61 | Figma Context MCP | GLips (Framelink) |  |  | GLips/Figma-Context-MCP | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | mcp 1 | 2026-12-01 |  |
| 62 | ComfyUI | Comfy Org |  |  | comfyanonymous/ComfyUI | GPL-3.0 | ok | 1 | 1 | 0 | 0 | 0 | 0 | tool 1 | 2026-12-01 | GPL-3.0: indexed and linked only. |
| 63 | Hugging Face Diffusers | Hugging Face |  |  | huggingface/diffusers | Apache-2.0 | ok | 58 | 57 | 57 | 0 | 1 | 1 | example 56, tool 1 | 2026-12-01 | Excluded — outside the published folders: 1 |
| 64 | Microsoft MCP | Microsoft |  |  | microsoft/mcp | MIT | ok | 10 | 5 | 5 | 0 | 5 | 0 | mcp 3, skill 2 | 2026-12-01 | Excluded — outside the published folders: 5 |
| 65 | Playwright MCP | Microsoft |  |  | microsoft/playwright-mcp | Apache-2.0 | ok | 1 | 1 | 1 | 0 | 0 | 0 | mcp 1 | 2026-12-01 |  |
| 66 | GitHub MCP Server | GitHub |  |  | github/github-mcp-server | MIT | ok | 19 | 19 | 19 | 0 | 0 | 0 | skill 18, mcp 1 | 2026-12-01 |  |
| 67 | AWS MCP Servers | AWS Labs |  |  | awslabs/mcp | Apache-2.0 | ok | 71 | 71 | 71 | 0 | 0 | 2 | mcp 63, skill 8 | 2026-12-01 |  |
| 68 | Cloudflare MCP Servers | Cloudflare |  |  | cloudflare/mcp-server-cloudflare | Apache-2.0 | ok | 17 | 17 | 17 | 0 | 0 | 0 | mcp 17 | 2026-12-01 |  |
| 69 | Supabase MCP | Supabase |  |  | supabase-community/supabase-mcp | Apache-2.0 | ok | 2 | 1 | 1 | 0 | 1 | 0 | mcp 1 | 2026-12-01 | Excluded — outside the published folders: 1 |
| 70 | Chrome DevTools MCP | Google Chrome DevTools |  |  | ChromeDevTools/chrome-devtools-mcp | Apache-2.0 | ok | 10 | 9 | 9 | 0 | 1 | 0 | skill 8, mcp 1 | 2026-12-01 | Excluded — contributor-only (hidden folder): 1 |
| 71 | Context7 | Upstash |  |  | upstash/context7 | MIT | ok | 15 | 7 | 7 | 0 | 8 | 0 | skill 5, mcp 1, plugin 1 | 2026-12-01 | Excluded — outside the published folders: 8 |
| 72 | Docker MCP Gateway | Docker |  |  | docker/mcp-gateway | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | mcp 1 | 2026-12-01 |  |
| 73 | Notion MCP Server | Notion |  |  | makenotion/notion-mcp-server | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | mcp 1 | 2026-12-01 |  |
| 74 | Stripe Agent Toolkit (MCP) | Stripe |  |  | stripe/agent-toolkit | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | mcp 1 | 2026-12-01 | stripe/agent-toolkit now serves the same repository as source 37 (stripe/ai). Only the MCP server entry is taken here; its skills are imported once under source 37. |
| 75 | Firecrawl MCP Server | Firecrawl (Mendable) |  |  | mendableai/firecrawl-mcp-server | MIT | ok | 1 | 1 | 1 | 0 | 0 | 0 | mcp 1 | 2026-12-01 |  |
| 76 | Microsoft Generative AI for Beginners | Microsoft |  |  | microsoft/generative-ai-for-beginners | MIT | ok | 22 | 22 | 22 | 0 | 0 | 0 | tutorial 22 | 2026-12-01 |  |
| 77 | Google Cloud Generative AI | Google Cloud |  |  | GoogleCloudPlatform/generative-ai | Apache-2.0 | ok | 41 | 41 | 41 | 0 | 0 | 3 | example 41 | 2026-12-01 |  |
| 78 | Hugging Face Agents Course | Hugging Face |  |  | huggingface/agents-course | Apache-2.0 | ok | 40 | 30 | 30 | 0 | 10 | 0 | tutorial 30 | 2026-12-01 | Excluded — quiz, conclusion or community page: 10 |
| 79 | Learn Prompting | Learn Prompting |  |  | trigaten/Learn_Prompting | CC-BY-NC-SA-4.0 | ok | 71 | 71 | 0 | 0 | 0 | 0 | tutorial 71 | 2026-12-01 | CC BY-NC-SA 4.0: lessons are indexed and linked, not copied. |
| 80 | Promptfoo | Promptfoo |  |  | promptfoo/promptfoo | MIT | ok | 266 | 242 | 242 | 0 | 24 | 10 | example 236, skill 4, tool 1, plugin 1 | 2026-12-01 | Excluded — outside the published folders: 24 |
| 81 | DSPy | Stanford NLP |  |  | stanfordnlp/dspy | MIT | ok | 44 | 44 | 26 | 0 | 0 | 1 | tutorial 43, tool 1 | 2026-12-01 |  |
| 82 | Intel OpenVINO Notebooks | Intel (OpenVINO) |  |  | openvinotoolkit/openvino_notebooks | Apache-2.0 | ok | 166 | 166 | 166 | 0 | 0 | 0 | example 166 | 2026-12-01 |  |
| 83 | Meta Llama Cookbook | Meta |  |  | meta-llama/llama-cookbook | MIT | ok | 29 | 29 | 29 | 0 | 0 | 0 | example 29 | 2026-12-01 |  |
| 84 | Mistral Cookbook | Mistral AI |  |  | mistralai/cookbook | MIT | ok | 35 | 35 | 35 | 0 | 0 | 4 | example 31, skill 4 | 2026-12-01 |  |
| 85 | Qwen-Agent | Qwen (Alibaba) |  |  | QwenLM/Qwen-Agent | Apache-2.0 | ok | 1 | 1 | 1 | 0 | 0 | 0 | tool 1 | 2026-12-01 |  |
| 86 | Ollama | Ollama |  |  | ollama/ollama | MIT | ok | 28 | 28 | 28 | 0 | 0 | 6 | tutorial 27, tool 1 | 2026-12-01 |  |
| 87 | Anthropic Knowledge Work Plugins | Anthropic | OFFICIAL_MARKETPLACE | FULL_IMPORT | anthropics/knowledge-work-plugins | Apache-2.0 | ok | 294 | 294 | 294 | 0 | 0 | 1 | skill 252, plugin 22, command 15, agent 5 | 2026-12-02 |  |
| 88 | Anthropic Financial Services | Anthropic | OFFICIAL_MARKETPLACE | FULL_IMPORT | anthropics/financial-services | Apache-2.0 | ok | 191 | 142 | 142 | 48 | 1 | 0 | skill 63, command 50, plugin 19, agent 10 | 2026-12-02 | Professional and educational finance workflows. Not investment advice and no guarantee of results. Excluded — contributor-only (hidden folder): 1 |
| 89 | Anthropic Claude Plugins Community | Anthropic (community index) | OFFICIAL_COMMUNITY_INDEX | FULL_IMPORT | anthropics/claude-plugins-community | Apache-2.0 | ok | 38 | 38 | 38 | 0 | 0 | 1 | skill 32, plugin 6 | 2026-12-02 | Community plugins listed by Anthropic. Being listed is not a safety review: each plugin is checked and licensed on its own. |
| 90 | Google Stitch Skills | Google Labs | OFFICIAL_VENDOR | FULL_IMPORT | google-labs-code/stitch-skills | Apache-2.0 | ok | 16 | 16 | 16 | 0 | 0 | 0 | skill 16 | 2026-12-02 |  |
| 91 | Cursor Official Plugins | Cursor | OFFICIAL_MARKETPLACE | FULL_IMPORT | cursor/plugins | No root license | ok | 193 | 130 | 130 | 1 | 62 | 0 | skill 115, agent 14, plugin 1 | 2026-12-02 | No root license; each plugin's own LICENSE decides. harness/ copies are skipped. Excluded — outside the published folders: 62 |
| 92 | Windsurf Cascade Customizations Catalog | Windsurf | OFFICIAL_VENDOR | FULL_IMPORT | Windsurf-Samples/cascade-customizations-catalog | MIT | ok | 7 | 7 | 7 | 0 | 0 | 1 | instruction 4, workflow 3 | 2026-12-02 | Windsurf rules are instructions and its workflows are Cascade workflows (run in Windsurf only). |
| 93 | Databricks Agent Skills | Databricks | OFFICIAL_VENDOR | METADATA_ONLY | databricks/databricks-agent-skills | Databricks-License | ok | 232 | 47 | 0 | 185 | 0 | 0 | skill 40, command 6, plugin 1 | 2026-12-02 | Databricks License (LicenseRef-Databricks): metadata and links only, no text is copied. |
| 94 | Android Skills | Google (Android) | OFFICIAL_VENDOR | FULL_IMPORT | android/skills | Apache-2.0 | ok | 43 | 42 | 42 | 0 | 1 | 1 | skill 42 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 95 | Adobe Skills | Adobe | OFFICIAL_VENDOR | FULL_IMPORT | adobe/skills | Apache-2.0 | ok | 231 | 231 | 231 | 0 | 0 | 1 | skill 205, plugin 20, agent 6 | 2026-12-02 | Some skills need Creative Cloud, Adobe services, OAuth or an MCP connection; check each skill's requirements. |
| 96 | Canva Agent Skills | Canva | OFFICIAL_VENDOR | FULL_IMPORT | canva-sdks/canva-skills | Apache-2.0 | ok | 21 | 20 | 20 | 0 | 1 | 0 | skill 20 | 2026-12-02 | Excluded — contributor-only (hidden folder): 1 |
| 97 | Figma MCP Server Guide | Figma | OFFICIAL_VENDOR | FULL_IMPORT | figma/mcp-server-guide | No root license | ok | 41 | 21 | 0 | 1 | 19 | 21 | skill 20, power 1 | 2026-12-02 | No license file: skills are listed with a link, not copied. Excluded — outside the published folders: 18; contributor-only (hidden folder): 1 |
| 98 | Figma Community Resources | Figma | DISCOVERY_INDEX | LINK_ONLY | figma/community-resources | MIT | ok | 0 | 0 | 0 | 0 | 0 | 0 |  | 2026-12-02 | A link list of Figma community plugins and widgets (not AI components). Used for discovery only; nothing imported. Reference source (compatibility/docs), no components. |
| 99 | ElevenLabs Plugin | ElevenLabs | OFFICIAL_VENDOR | FULL_IMPORT | elevenlabs/plugin | No root license | ok | 48 | 46 | 0 | 1 | 1 | 46 | skill 44, mcp 1, command 1 | 2026-12-02 | Replaces the older elevenlabs/elevenlabs-mcp (kept as history, not a separate source). No license file: skills are link-only. Excluded — contributor-only (hidden folder): 1 |
