// Writes the markdown that a round posts.
import { findingMarker, roundMarker } from './rounds.js';

const RESULTS = { fixed: 'Fixed', not_fixed: 'Not fixed', withdrawn: 'Withdrawn' };

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
const titleOf = (finding) => oneLine(finding.title).replace(/\.$/, '');
const severityOf = ({ severity }) => severity[0].toUpperCase() + severity.slice(1);

/**
 * Stops the model's text from notifying people: a package such as @types/node reads as a mention
 * of a GitHub account. An invisible space after the "@" prevents that. Code is left as it is.
 */
export function withoutMentions(markdown) {
  return markdown
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, index) => (index % 2 === 1 ? part : part.replace(/@(?=\w)/g, '@​')))
    .join('');
}

function detailsOf(finding) {
  return `${finding.evidence.trim()}\n\n**Suggestion:** ${finding.suggestion.trim()}`;
}

/** A comment on a line of code. */
export function inlineComment(finding) {
  const heading = `**${severityOf(finding)}: ${titleOf(finding)}.** (${finding.id})`;
  const text = withoutMentions(`${heading}\n\n${detailsOf(finding)}`);
  return `${text}\n\n${findingMarker(finding.id)}`;
}

/** The reply on an earlier finding's thread. */
export function confirmationReply({ result, evidence }, round) {
  return withoutMentions(`**${RESULTS[result]}** (round ${round}). ${evidence.trim()}`);
}

/**
 * The body of the review. `changedReviewFiles` lists the parts of the review loop itself that the
 * pull request changes: they ran in their changed form, so a person has to judge them.
 */
export function reviewSummary({ outcome, answer, head, model, runUrl, changedReviewFiles }) {
  const sections = [
    `## Agent review, round ${outcome.round}`,
    answer.summary.trim(),
    incompleteNote(outcome),
    findingsTable(outcome.findings),
    ...outcome.findings.filter((finding) => !finding.inline).map(collapsedFinding),
    bulletList('Earlier findings', outcome.rechecked.map(recheckedItem)),
    bulletList('Checked', answer.checked),
    bulletList('Not checked', answer.not_checked),
    changedReviewNote(changedReviewFiles),
    `<sub>Commit ${head.slice(0, 7)}, ${model}, [run](${runUrl})</sub>`,
  ];
  const text = withoutMentions(sections.filter((section) => section !== '').join('\n\n'));
  return `${roundMarker(stateToRecord(outcome, head))}\n${text}`;
}

/** What the next round needs to know. The evidence stays out: it is already in the posted text. */
function stateToRecord({ round, findings, settled, incompleteReason }, head) {
  return {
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
}

function incompleteNote({ incompleteReason }) {
  return incompleteReason && `**This review is incomplete.** ${incompleteReason.trim()}`;
}

function findingsTable(findings) {
  if (findings.length === 0) return '';
  const rows = findings.map((finding) => {
    const problem = titleOf(finding).replaceAll('|', '\\|');
    const where = `\`${finding.path}:${finding.line}\``;
    return `| ${finding.id} | ${severityOf(finding)} | ${where} | ${problem} |`;
  });
  return ['| Finding | Severity | Where | Problem |', '|---|---|---|---|', ...rows].join('\n');
}

function collapsedFinding(finding) {
  const heading = `${finding.id}: ${titleOf(finding)}`;
  return `<details><summary>${heading}</summary>\n\n${detailsOf(finding)}\n\n</details>`;
}

function recheckedItem({ id, confirmation }) {
  if (confirmation === null) return `${id}: not checked again, so it stays open.`;
  return `${id}: ${RESULTS[confirmation.result]}. ${confirmation.evidence}`;
}

function bulletList(heading, items) {
  if (items.length === 0) return '';
  return [`**${heading}**`, ...items.map((item) => `- ${oneLine(item)}`)].join('\n');
}

function changedReviewNote(files) {
  if (files.length === 0) return '';
  const names = files.map((file) => `\`${file}\``).join(', ');
  return `**This pull request changes the review loop itself** (${names}), and this round ran the changed version. Read those changes yourself before relying on the result.`;
}
