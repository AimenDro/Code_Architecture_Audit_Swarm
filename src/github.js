const { Octokit } = require("@octokit/rest");
const { createAppAuth } = require("@octokit/auth-app");
const fs = require("fs");

// Create an authenticated Octokit instance for a specific installation
function getOctokit(installationId) {
  const privateKey = fs.readFileSync(process.env.GITHUB_PRIVATE_KEY_PATH, "utf8");

  return new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId: process.env.GITHUB_APP_ID,
      privateKey,
      installationId,
    },
  });
}

// Build a readable diff string from the files changed in a PR.
// Pure function: no network access, easy to test offline.
function buildDiff(files) {
  return files
    .filter((f) => f.patch) // skip binary files
    .map((f) => `### File: ${f.filename}\n${f.patch}`)
    .join("\n\n");
}

// Format the AI's review comments for GitHub's Review API.
// Pure function: no network access, easy to test offline.
function formatReviewComments(comments) {
  return comments.map((c) => ({
    path: c.file, // which file
    line: c.line, // which line number
    body: `🤖 **AI Review**\n\n**Issue:** ${c.issue}\n\n**Suggestion:** ${c.suggestion}`,
    side: "RIGHT", // RIGHT = new version of the file
  }));
}

// Fetch all changed files and their diffs for a pull request
async function getPRDiff({ owner, repo, pullNumber, installationId }) {
  const octokit = getOctokit(installationId);

  const { data: files } = await octokit.pulls.listFiles({
    owner,
    repo,
    pull_number: pullNumber,
  });

  return buildDiff(files);
}

// Post the AI's review comments as an inline GitHub Pull Request Review
async function postReviewComments({
  owner,
  repo,
  pullNumber,
  commitSha,
  comments,
  installationId,
}) {
  const octokit = getOctokit(installationId);

  await octokit.pulls.createReview({
    owner,
    repo,
    pull_number: pullNumber,
    commit_id: commitSha,
    event: "COMMENT", // post comments without approving/rejecting
    comments: formatReviewComments(comments),
  });
}

module.exports = { getPRDiff, postReviewComments, buildDiff, formatReviewComments };
