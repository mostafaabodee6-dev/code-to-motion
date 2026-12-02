# skilo

Command line for [Skilo](https://skilo.site): search the catalog and install skills (SKILL.md) into your AI tool.
One file, no dependencies, Node 18+.

```bash
npx skilo search pdf
npx skilo info <id>
npx skilo add <id> --tool claude-code --dry-run   # show the plan, write nothing
npx skilo add <id> --tool claude-code             # asks before writing
npx skilo list
npx skilo update
npx skilo remove <id>
npx skilo doctor
```

What it does and does not do:

- Only writes the item's text file into the tool's skills folder (for example `.claude/skills/<name>/SKILL.md`), after you confirm.
- Never runs scripts, hooks or commands from the downloaded item.
- Checks the file hash against Skilo's security report, refuses symlinks and paths outside the target folder,
  backs up any file it replaces (`.skilo-backup/`) and records installs in `skilo-lock.json`.
- Items whose text Skilo does not copy (license or source policy) are shown with their source link only.

The security report is a static text check with listed rules, not a guarantee that an item is safe.
Docs: https://skilo.site/docs/cli/ · Rules: https://skilo.site/docs/security-scan/
