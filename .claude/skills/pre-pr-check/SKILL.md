---
name: pre-pr-check
description: Check finished work in MetroLens before it is committed, pushed or opened as a pull request. Runs the CI checks from a clean state, reviews the diff and reports. Use it when a slice is done, or after fixing review findings.
---

# Check before a pull request

Find what CI or the reviewer would find, before they do. This skill reports; it does not commit.

## 1. Run the checks as CI does

CI starts from a fresh checkout. Old build output and cached results can hide a failure, so remove the first and ignore the second. From the repo root, in Bash:

```bash
rm -rf apps/*/dist packages/*/dist
export TURBO_FORCE=true
pnpm install --frozen-lockfile && pnpm format:check && pnpm lint && pnpm build && pnpm typecheck && pnpm test
```

Compare this with the steps in `.github/workflows/ci.yml`. If they differ, follow the workflow and correct this skill.

If the change touches `compose.yaml`, run `docker compose config --quiet`. If it touches `apps/api`, a package it uses, or the lockfile, also build and smoke-test the API image as the last two steps of the workflow do. Run the container detached, and remove it afterwards. If Docker is not running, say that this was not checked.

Fix the cause of a failure. Never skip or weaken a test or a rule. After a fix, run everything again.

## 2. Review the change

Run `git status` and read the whole diff against `main`, including uncommitted and untracked files. CI sees only what is committed, so a needed file that is untracked will break it. Look for:

- **Scope:** anything that this slice does not need.
- **Rules:** the architecture rules and the comment rules in `AGENTS.md`.
- **Tests:** each new behaviour has a test that fails when the behaviour breaks.
- **Stale text:** search the docs, the README and the comments for what the change made untrue, including names and commands it changed.
- **Roadmap:** if the change finishes a step, update the `ROADMAP` block in `docs/roadmap-status.html`. If it changes the scope, update `docs/roadmap.md` too.
- **Private content:** no secrets, personal data, local paths or content from private repositories. This repository is public.

## 3. Report and wait

Give the user:

1. what changed, with links to the files worth reading first;
2. the result of each check, and what was not checked and why. Say "passes" only for what ran in step 1 on the final code;
3. the proposed commit message, as a Conventional Commit.

Then ask for approval and stop. Do not commit, push or open the pull request until the user has seen the changes and agreed. Approval of a plan is not approval of the code.
