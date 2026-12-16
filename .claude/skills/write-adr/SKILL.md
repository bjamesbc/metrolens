---
name: write-adr
description: Write an architecture decision record (ADR) in docs/adr. Use it when a significant, hard-to-reverse technical decision has been made, when a planned ADR is due, or when a decision replaces an earlier one.
argument-hint: '<the decision>'
---

# Write an ADR

An ADR tells a future reader why a decision was made and what it cost. The reader can see the code, but not the reasons or the options that were rejected.

Decision: $ARGUMENTS

## 1. Decide whether it needs one

Write an ADR when the decision is costly to reverse, or when a newcomer would ask "why not X?". Otherwise say so and stop: a code comment or the pull request description is enough.

Record only a decision that has been made. If it is still open, give the user the options and a recommendation, with the facts checked as in step 2, and write the ADR after they choose. If the question is one part of a planned ADR, ask whether to decide it now or together with the rest.

## 2. Gather the facts

- Find the number. Planned ADRs have theirs in `AGENTS.md` and `docs/roadmap.md`. Any other takes the next number that neither those lists nor `docs/adr/` uses.
- Find the real reasons in `docs/roadmap.md`, the code, the related pull requests and the conversation.
- Never invent a reason, a rejected option or a measurement. Collect everything you cannot find, ask the user once, and wait for the answers before you write.
- Check facts that change, such as prices, limits and versions, against the official source. Link it and give the date.

## 3. Write it

Create `docs/adr/<number>-<short-title>.md`, for example `docs/adr/003-pgvector.md`, and keep it to about one page:

```markdown
# ADR-<number>: <the decision, as a statement>

- Status: Accepted
- Date: <YYYY-MM-DD, the day it was decided>

## Context

The problem, the constraints that mattered, and the options that were considered.

## Decision

What was chosen, and the reasons that settled it. Why each other option lost, in a sentence or two. If no other was considered, say so.

## Consequences

What gets easier, what gets harder, and what would make us look at this again.
```

Be honest about the costs. An ADR with only benefits is not useful.

## 4. Connect it

- Link to the ADR from the document or code where a reader would ask the question, and turn plain mentions of its number in the docs into links. Take it off the planned list in `AGENTS.md`. If `docs/roadmap.md` explains the same reasons, shorten that text to a link.
- Keep an accepted ADR as it is, apart from typos and its status. When a decision changes, write a new ADR, and set the old one's status to `Superseded by ADR-<number>`, with a link.

Finish with the `pre-pr-check` skill.
