const { describe, test } = require("node:test");
const assert = require("node:assert/strict");

// Dummy key only — requiring the module constructs the OpenAI client,
// but no request is ever made.
process.env.OPENAI_API_KEY = "test-key";

const { parseReviewResponse } = require("../src/openai");

const VALID = [
  { file: "src/index.js", line: 12, issue: "Hardcoded key.", suggestion: "Use an env var." },
];

describe("parseReviewResponse", () => {
  test("parses a plain JSON array", () => {
    assert.deepEqual(parseReviewResponse(JSON.stringify(VALID)), VALID);
  });

  test("parses a ```json fenced reply", () => {
    const raw = "```json\n" + JSON.stringify(VALID) + "\n```";
    assert.deepEqual(parseReviewResponse(raw), VALID);
  });

  test("parses a plain ``` fenced reply", () => {
    const raw = "```\n" + JSON.stringify(VALID) + "\n```";
    assert.deepEqual(parseReviewResponse(raw), VALID);
  });

  test("returns an empty array for an empty result", () => {
    assert.deepEqual(parseReviewResponse("[]"), []);
  });

  test("returns an empty array for invalid JSON instead of throwing", () => {
    assert.deepEqual(parseReviewResponse("this is not json"), []);
    assert.deepEqual(parseReviewResponse("{not json"), []);
  });

  test("filters out items with the wrong shape", () => {
    const mixed = [
      { file: "src/a.js", line: 1, issue: "Bad.", suggestion: "Fix it." },
      { file: "src/b.js", line: "3", issue: "Bad.", suggestion: "Fix it." }, // line must be a number
      { file: "src/c.js", line: 5, issue: "Bad." }, // missing suggestion
      { line: 7, issue: "Bad.", suggestion: "Fix it." }, // missing file
      "not an object",
    ];
    assert.deepEqual(parseReviewResponse(JSON.stringify(mixed)), [mixed[0]]);
  });
});
