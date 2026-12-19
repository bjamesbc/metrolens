# Agent review

Claude reviews pull requests before a person merges them. It skips drafts, and pull requests from forks and Dependabot. This page explains how the loop works, how to answer a review and how to change its settings.

## The loop

1. Opening a pull request, or pushing to one, starts a round. A newer push cancels a round in progress.
2. The job waits for CI to finish on the same commit, for at most 10 minutes. The review runs even when CI failed, so that one round reports every problem.
3. The reviewer reads the whole change, the code around it and the CI result. It follows the instructions in [the `pr-review` skill](../.claude/skills/pr-review/SKILL.md).
4. A script posts the result as one review and sets the `agent-review` status on the commit.
5. The author fixes or declines each finding and pushes. The next round checks every open finding again, then reviews what changed since the last complete review and the code those edits affect.

Later rounds report a problem in code that did not change only if the new edits cause it or if it is high. Reviewing everything again on each push would keep raising new, smaller points, and the loop would not settle. The cost is that a medium or low problem missed in the first round may never be reported. After a rebase or another rewrite of the branch, the next round reviews the whole change again.

The loop stops after three rounds by default. What is still open then is for a person to decide.

## Answering a review

| Severity | Where it appears | What to do |
|---|---|---|
| High, medium | A comment on the code | Fix it, or reply on the comment with the reason to decline. Then resolve the conversation, which `main` requires before a merge |
| Low | The review's summary | Optional |

A finding on a line that cannot take a comment also appears in the summary, whatever its severity.

One review covers bugs, security, tests and design. Design findings, such as duplicated rules or needless abstraction, are low unless they break a rule in `AGENTS.md`, and there are at most five per review. The reviewer never edits code, so a design fix is pushed like any other change and the next round checks it for bugs. Size and complexity limits are lint rules in `eslint.config.mjs`, not a matter for the reviewer.

The reviewer never approves a pull request. Its status does not block a merge by itself: green means no high or medium finding is open, and red means that one is, or that the review did not finish. A person always decides.

## Why it is built this way

This repository is public, so anyone can comment on a pull request, and text can carry instructions aimed at the reviewer. The design assumes that the model can be tricked, and limits what that could achieve.

- **The model cannot write to GitHub.** It runs in a job whose token can only read. A second job holds the write token, and runs a tested script instead of a model.
- **The model sees only trusted text.** It gets the description and the replies of people with a role in this repository. It has no tool for reading other comments.
- **Pull requests from forks are not reviewed.** GitHub does not give them the Claude token. Dependabot's pull requests are skipped for the same reason.
- **The model cannot run the pull request's code.** It only gets tools that read, and the job installs no packages. CI runs the tests, in a job without the Claude token.
- **A pull request cannot rewrite its reviewer's instructions.** The skill and `CLAUDE.md` always come from `main`. The workflow and the script do run from the pull request, and part of the script runs in the job that holds the Claude token. Only people who can push to this repository can change them that way. When a pull request does, the review says so and a person has to read that change.
- **Only this workflow's own reviews count.** Each review records its round in a hidden comment. The script ignores copies of it from any other account.

The trade-off is that the reviewer cannot test an idea, only reason about it.

## Where things are

| Piece | Location |
|---|---|
| Workflow | `.github/workflows/agent-review.yml` |
| Reviewer's instructions | `.claude/skills/pr-review/SKILL.md` |
| Script that counts rounds and posts | `tooling/agent-review/` |
| Format of the model's answer | `tooling/agent-review/answer.schema.json` |

## Settings

- **Skip a pull request:** add the label `agent-review:skip` before pushing.
- **Number of rounds:** set the repository variable `AGENT_REVIEW_MAX_ROUNDS` (default `3`).
- **Depth:** set the repository variable `AGENT_REVIEW_EFFORT` (default `high`). A higher level is slower and uses more of the subscription's limits.
- **Token:** the secret `CLAUDE_CODE_OAUTH_TOKEN` holds a Claude subscription token, created with `claude setup-token`. Reviews count against that subscription's usage limits. Create a new token when it expires.
