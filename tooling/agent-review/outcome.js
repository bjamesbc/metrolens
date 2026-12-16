// Decides the result of a round from the model's answer. The model reports what
// it found; ids, where a finding is shown and what is still open are decided here.

const SEVERITIES = ['high', 'medium', 'low'];

/** High and medium findings must be settled before a merge; low ones are suggestions. */
const isBlocking = (finding) => finding.severity !== 'low';

/**
 * The lines of a file's new version that its patch shows, changed or not. GitHub accepts a
 * review comment only on these lines, and rejects the whole review if one comment is elsewhere.
 * Empty when there is no patch, as for a binary or very large file.
 */
export function commentableLines(patch = '') {
  const lines = new Set();
  let current = 0;
  for (const text of patch.split('\n')) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(text);
    if (hunk) current = Number(hunk[1]);
    else if (text.startsWith('+') || text.startsWith(' ')) lines.add(current++);
    // Removed lines and "\ No newline at end of file" have no line in the new version.
  }
  return lines;
}

/**
 * A blocking finding becomes a comment on the code, which `main` requires to be resolved before a
 * merge. A low one stays in the summary, as does any finding on a line that cannot take a comment.
 *
 * `earlier` holds the findings still open before this round. One that the model did not confirm
 * stays open, and a confirmation for an id that is not among them is ignored.
 */
export function buildOutcome({ answer, round, files, earlier }) {
  const lines = new Map(files.map((file) => [file.filename, commentableLines(file.patch)]));
  const findings = answer.findings
    .toSorted((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
    .map((finding, index) => ({
      ...finding,
      id: `r${round}-${index + 1}`,
      inline: isBlocking(finding) && (lines.get(finding.path)?.has(finding.line) ?? false),
    }));

  const confirmations = new Map(answer.confirmations.map((item) => [item.id, item]));
  const rechecked = earlier.map((finding) => ({
    ...finding,
    confirmation: confirmations.get(finding.id) ?? null,
  }));
  const isSettled = ({ confirmation }) =>
    confirmation !== null && confirmation.result !== 'not_fixed';
  const stillOpen = rechecked.filter((finding) => !isSettled(finding));

  return {
    round,
    findings,
    rechecked,
    settled: rechecked.filter(isSettled).map((finding) => finding.id),
    blockingCount: [...findings, ...stillOpen].filter(isBlocking).length,
    incompleteReason: answer.incomplete_reason.trim(),
  };
}

/** The commit status for a completed round. GitHub allows 140 characters in a description. */
export function statusFor({ round, blockingCount, incompleteReason }) {
  if (incompleteReason) {
    return { state: 'failure', description: `Round ${round}: incomplete, see the review` };
  }
  if (blockingCount > 0) {
    const findings = blockingCount === 1 ? 'finding' : 'findings';
    return {
      state: 'failure',
      description: `Round ${round}: ${blockingCount} high or medium ${findings} open`,
    };
  }
  return { state: 'success', description: `Round ${round}: no high or medium findings open` };
}
