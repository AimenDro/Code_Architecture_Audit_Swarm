const { describe, test } = require("node:test");
const assert = require("node:assert/strict");

// Dummy key only — requiring the module constructs the OpenAI client,
// but no request is ever made.
process.env.OPENAI_API_KEY = "test-key";

const { buildDiff, formatReviewComments } = require("../src/github");

describe("buildDiff", () => {
  test("formats each changed file with its patch", () => {
    const files = [
      { filename: "src/index.js", patch: "@@ -1,2 +1,2 @@\n-old\n+new" },
      { filename: "src/util.js", patch: "@@ -5,1 +5,1 @@\n-x\n+y" },
    ];
    const diff = buildDiff(files);
    assert.match(diff, /### File: src\/index\.js\n@@ -1,2 \+1,2 @@/);
    assert.match(diff, /### File: src\/util\.js/);
    assert.ok(diff.indexOf("src/index.js") < diff.indexOf("src/util.js"));
  });

  test("skips files without a patch (binary files)", () => {
    const files = [
      { filename: "logo.png" },
      { filename: "src/index.js", patch: "patch-here" },
    ];
    const diff = buildDiff(files);
    assert.ok(!diff.includes("logo.png"));
    assert.ok(diff.includes("src/index.js"));
  });

  test("returns an empty string when no file has a patch", () => {
    assert.equal(buildDiff([]), "");
    assert.equal(buildDiff([{ filename: "logo.png" }]), "");
  });
});

describe("formatReviewComments", () => {
  test("maps AI comments to GitHub review comment objects", () => {
    const comments = [
      { file: "src/index.js", line: 12, issue: "Hardcoded key.", suggestion: "Use an env var." },
    ];
    const [formatted] = formatReviewComments(comments);
    assert.equal(formatted.path, "src/index.js");
    assert.equal(formatted.line, 12);
    assert.equal(formatted.side, "RIGHT");
    assert.match(formatted.body, /Hardcoded key\./);
    assert.match(formatted.body, /Use an env var\./);
    assert.match(formatted.body, /AI Review/);
  });

  test("returns an empty array when there are no comments", () => {
    assert.deepEqual(formatReviewComments([]), []);
  });
});
