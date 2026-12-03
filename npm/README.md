# Skilo CLI & Local MCP 2.0

Discover, verify, install, update and remove AI skills from [Skilo](https://skilo.site). The public website and catalog require no Skilo account.

The remote `https://skilo.site/mcp` endpoint provides catalog discovery and plans. **The local stdio server actually changes files**, inside one explicitly selected project, after a native MCP form asks for human approval of the exact file/hash/metadata plan.

## Installation and connection

Use the verified package download and configuration generator at **https://skilo.site/connect/**. It generates a configuration using your actual project path, without uploading it. Node.js 20.19+ and npm are required. Registry publication of the name `skilo` must be verified before using a registry-based `npx skilo` command. The official website also hosts this exact package as a versioned `.tgz` for npm/npx installation; lifecycle scripts are disabled in the provided configuration.

Run the installed `skilo` command with `mcp --project` followed by the actual absolute path to your project. Filesystem roots and the home directory itself are refused. Do not use `--yes`, `--user` or `--force` with `mcp`; there is no tool-argument approval bypass.

Local tools:

| Tool | Behavior |
| --- | --- |
| `preview_local_change` | Read-only preview: action, ID, tool, full hashes, exact file/lock/backup paths |
| `install_skill` | Validated SKILL.md installation, with a new native form approval |
| `update_skill` | Fresh validated content for a recorded skill, with approval and replacement backup |
| `remove_skill` | Approved removal of a recorded skill, preserving a backup |
| `list_installed_skills` | Local lockfile inventory and hash verification; no recursive scan or upload |

Nine catalog tools remain available through the bridge: `search_skills`, `recommend_skills`, `get_skill`, `check_compatibility`, `scan_skill`, `install_plan`, `search_agents`, `search_prompts`, `check_updates`.

## Approval and integrity

The MCP host must advertise standard **form elicitation** and render the approval to the user. Decline, cancel, unchecked approval, timeout, cancellation, unsupported clients, changed local files, symlinks and hardlinks block writes. A model cannot approve through an `approve` tool argument. The approved plan binds the exact content hash and destination; local state is revalidated before changes. Concurrent write requests are refused while another plan awaits approval.

Only SKILL.md, `skilo-lock.json` and explicitly listed replacement/removal backups are changed. No imported scripts, hooks or commands run. License, reviewed HTTPS source, scan hash, full SHA-256, documented compatibility and safe paths are checked before approval. Static text checks do not guarantee safety or authenticate an upstream author. Supporting skill assets/scripts are not installed.

Trust the MCP host: a malicious client can forge elicitation responses, just as a process with filesystem access can bypass this application. This is an application approval boundary, not an operating-system sandbox. Atomic replacement is per file; abrupt process termination between skill and lockfile changes may require inspection with `doctor` and recovery from the backup. A concurrent hostile local process replacing directories is outside this protection boundary. No Windows or native-editor end-to-end certification is claimed.

## Terminal commands

The CLI also supports `search`, `info`, `recommend`, `check`, `add`, `add-pack`, `packs`, `list`, `check-updates`, `update`, `remove`, and `doctor`. Run a command without required arguments for its usage. Installation/update/removal show the plan and ask interactively. Noninteractive `--yes` is an explicit operator approval flag and must never be added by an agent without authorization. `--dry-run` writes nothing.

## بالعربية

الإصدار المحلي يثبّت ويحدّث ويحذف السكلز فعليًا داخل مجلد مشروع محدد. يعرض نموذج موافقة داخل العميل يتضمن الملفات والبصمات والنسخ الاحتياطية. بدون دعم نموذج الموافقة تُرفض الكتابة، ويمكن استخدام CLI التفاعلي. الربط البعيد للبحث والخطط، أما التعديل على جهازك فيحتاج تشغيل الحزمة محليًا. لا تُرسل مسارات مشروعك أو محتوى ملفاتك إلى Skilo، ولا تُنفذ سكربتات السكلز.

Source, deployment and tests: https://github.com/mostafaabodee6-dev/code-to-motion
