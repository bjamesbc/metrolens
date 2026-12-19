@AGENTS.md

# Claude Code only

The rules for this repository are in `AGENTS.md`, imported above, so that every coding agent reads the same ones. Change them there. Keep this file for what only Claude Code needs.

- `.claude/settings.json` enforces the limits in "Limits for agents" with permission rules. When you change a limit, change both. `docs/local-development.md` explains how the rules work.
- A hook runs Prettier on each file you edit, so a file can change right after your edit.
