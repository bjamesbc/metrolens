// Works out where a pull request is in the review loop. GitHub is the only
// storage: each posted review starts with a hidden comment that records the
// round, the reviewed commit, whether the review was complete, its findings and
// the earlier findings it settled.

/**
 * The account GitHub Actions posts as. Only its reviews count as rounds. In a
 * public repository anyone can review a pull request, so a copied marker from
 * another account must not add findings, settle them or use up a round.
 */
const BOT = 'github-actions[bot]';

/** Accounts whose replies the reviewer may read. A stranger's reply could try to instruct it. */
const TRUSTED_ASSOCIATIONS = ['OWNER', 'MEMBER', 'COLLABORATOR'];

const ROUND_MARKER = /^<!-- agent-review-round (.*) -->$/;
const FINDING_MARKER = /^<!-- agent-review-finding (r\d+-\d+) -->$/;

/**
 * The hidden first line of a review: what the next round needs to know about this one. The evidence
 * stays out, because the posted text already has it. Escapes ">" so a finding's title cannot close
 * the comment early.
 */
export function roundMarker({ round, findings, settled, incompleteReason }, head) {
  const state = {
    round,
    head,
    complete: incompleteReason === '',
    findings: findings.map(({ id, severity, path, line, title }) => ({
      id,
      severity,
      path,
      line,
      title,
    })),
    settled,
  };
  return `<!-- agent-review-round ${JSON.stringify(state).replaceAll('>', '\\u003e')} -->`;
}

/** The hidden last line of an inline comment, which ties its thread to a finding. */
export function findingMarker(id) {
  return `<!-- agent-review-finding ${id} -->`;
}

/** The recorded state of every round posted so far, oldest first, each with its full text as `summary`. */
export function postedRounds(reviews) {
  return reviews
    .filter((review) => review.user?.login === BOT)
    .map((review) => ({
      marker: ROUND_MARKER.exec(review.body.split(/\r?\n/, 1)[0]),
      summary: review.body,
    }))
    .filter(({ marker }) => marker !== null)
    .map(({ marker, summary }) => ({ ...JSON.parse(marker[1]), summary }))
    .sort((a, b) => a.round - b.round);
}

/**
 * The next round, and the reason to skip it, which is empty when it should run:
 * - `already-reviewed`: this commit has a review, so a re-run would post it twice.
 * - `round-limit`: the loop has used its rounds and a person should decide.
 */
export function nextRound(rounds, head, maxRounds) {
  const round = rounds.length + 1;
  if (rounds.some((posted) => posted.head === head)) return { round, skip: 'already-reviewed' };
  if (round > maxRounds) return { round, skip: 'round-limit' };
  return { round, skip: '' };
}

/**
 * The commit of the latest complete round, which the next round compares with to see what is new.
 * Empty when there is none. An incomplete round does not count: the code it missed would
 * otherwise never be reviewed.
 */
export function lastReviewedCommit(rounds) {
  return rounds.findLast((posted) => posted.complete)?.head ?? '';
}

/** Findings from all rounds that no later round has settled as fixed or withdrawn. */
export function openFindings(rounds) {
  const settled = new Set(rounds.flatMap((posted) => posted.settled));
  return rounds.flatMap((posted) => posted.findings).filter((finding) => !settled.has(finding.id));
}

/**
 * Adds each finding's comment thread: the comment's id and text, and the replies from people
 * with a role in the repository. `thread` is null for a finding that only appears in a summary.
 */
export function withThreads(findings, comments) {
  const threads = new Map();
  for (const comment of comments) {
    if (comment.user?.login !== BOT || comment.in_reply_to_id) continue;
    const marker = FINDING_MARKER.exec(comment.body.trimEnd().split(/\r?\n/).at(-1));
    if (marker) threads.set(marker[1], comment);
  }
  return findings.map((finding) => {
    const comment = threads.get(finding.id);
    if (!comment) return { ...finding, thread: null };
    const replies = comments
      .filter((reply) => reply.in_reply_to_id === comment.id)
      .filter((reply) => TRUSTED_ASSOCIATIONS.includes(reply.author_association))
      .map((reply) => ({ author: reply.user.login, text: reply.body }));
    return { ...finding, thread: { commentId: comment.id, text: comment.body, replies } };
  });
}
