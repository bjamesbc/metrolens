import { execFileSync } from 'node:child_process';

/**
 * A small client for one pull request, over the `gh` command that GitHub's runners include.
 * It needs GH_TOKEN in the environment: read access for the first four calls, write for the rest.
 * Every call throws when GitHub refuses the request, after `gh` has printed the reason.
 */
export function createGitHub(repository, number) {
  const pull = `repos/${repository}/pulls/${number}`;
  return {
    pullRequest: () => request('GET', pull),
    reviews: () => requestAll(`${pull}/reviews`),
    comments: () => requestAll(`${pull}/comments`),
    files: () => requestAll(`${pull}/files`),
    postReview: (review) => request('POST', `${pull}/reviews`, review),
    reply: (commentId, body) => request('POST', `${pull}/comments/${commentId}/replies`, { body }),
    setStatus: (commit, status) =>
      request('POST', `repos/${repository}/statuses/${commit}`, status),
  };
}

function request(method, route, body) {
  const args = ['api', route, '--method', method];
  if (body === undefined) return JSON.parse(gh(args));
  // Through stdin, so text written by the model never becomes part of a command.
  return JSON.parse(gh([...args, '--input', '-'], JSON.stringify(body)));
}

function requestAll(route) {
  return JSON.parse(gh(['api', route, '--paginate', '--slurp'])).flat();
}

function gh(args, input) {
  return execFileSync('gh', args, {
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'inherit'],
    // Node's default of 1 MB is too small for the patches of a large pull request.
    maxBuffer: 50 * 1024 * 1024,
  });
}
