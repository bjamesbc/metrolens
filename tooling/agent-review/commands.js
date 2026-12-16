// The two steps around the model. `prepare` runs before it and gathers what it
// may read; `post` runs after it, in a job of its own, and publishes its answer.
import { confirmationReply, inlineComment, reviewSummary } from './format.js';
import { buildOutcome, statusFor } from './outcome.js';
import {
  lastReviewedCommit,
  nextRound,
  openFindings,
  postedRounds,
  withThreads,
} from './rounds.js';

/** The parts of the loop that run from the pull request. The skill always comes from main. */
const isReviewFile = (path) =>
  path === '.github/workflows/agent-review.yml' || path.startsWith('tooling/agent-review/');

/**
 * Decides whether to review this commit, and collects the context for the model. The workflow
 * gives the model no tool that reads comments, so it sees only the replies selected here.
 */
export function prepare(github, { head, maxRounds }) {
  const rounds = postedRounds(github.reviews());
  const { round, skip } = nextRound(rounds, head, maxRounds);
  const { title, body } = github.pullRequest();
  return {
    skip,
    context: {
      round,
      title,
      description: body ?? '',
      last_reviewed_commit: lastReviewedCommit(rounds),
      open_findings: withThreads(openFindings(rounds), github.comments()),
      earlier_summaries: rounds.map((posted) => posted.summary),
    },
  };
}

/**
 * Publishes the round: one review, a reply on each earlier thread that was checked again, and the
 * commit status. `answer` is the model's JSON text, or empty when the review did not finish.
 */
export function post(github, { head, maxRounds, skip, answer, model, runUrl }) {
  const setStatus = (status) =>
    github.setStatus(head, { context: 'agent-review', target_url: runUrl, ...status });

  if (skip === 'already-reviewed') return;
  if (skip === 'round-limit') {
    const description = `All ${maxRounds} rounds are used. A person decides the rest.`;
    setStatus({ state: 'failure', description });
    return;
  }
  if (!answer) {
    setStatus({ state: 'error', description: 'The review did not finish. See the run.' });
    return;
  }

  const parsedAnswer = JSON.parse(answer);
  const rounds = postedRounds(github.reviews());
  const files = github.files();
  const outcome = buildOutcome({
    answer: parsedAnswer,
    round: rounds.length + 1,
    files,
    earlier: withThreads(openFindings(rounds), github.comments()),
  });

  github.postReview({
    commit_id: head,
    event: 'COMMENT',
    body: reviewSummary({
      outcome,
      answer: parsedAnswer,
      head,
      model,
      runUrl,
      changedReviewFiles: files.map((file) => file.filename).filter(isReviewFile),
    }),
    comments: outcome.findings
      .filter((finding) => finding.inline)
      .map((finding) => ({
        path: finding.path,
        line: finding.line,
        side: 'RIGHT',
        body: inlineComment(finding),
      })),
  });
  for (const { thread, confirmation } of outcome.rechecked) {
    if (thread && confirmation) {
      github.reply(thread.commentId, confirmationReply(confirmation, outcome.round));
    }
  }
  setStatus(statusFor(outcome));
}
