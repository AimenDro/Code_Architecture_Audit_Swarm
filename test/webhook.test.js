const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");

// The webhook module pulls in the OpenAI client at require time, so the
// API key env var must exist (a dummy value is enough — no request is made).
process.env.GITHUB_WEBHOOK_SECRET = "test-webhook-secret";
process.env.OPENAI_API_KEY = "test-key";

const { verifySignature, handleWebhook } = require("../src/webhook");

const RAW_BODY = Buffer.from(JSON.stringify({ action: "opened" }));

function sign(body, secret = process.env.GITHUB_WEBHOOK_SECRET) {
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(body);
  return "sha256=" + hmac.digest("hex");
}

function makeReq(signature, rawBody = RAW_BODY) {
  return { headers: { "x-hub-signature-256": signature }, rawBody };
}

describe("verifySignature", () => {
  test("correct signature passes", () => {
    assert.equal(verifySignature(makeReq(sign(RAW_BODY))), true);
  });

  test("wrong signature fails", () => {
    assert.equal(verifySignature(makeReq(sign(RAW_BODY, "a-different-secret"))), false);
  });

  test("missing signature fails", () => {
    assert.equal(verifySignature({ headers: {}, rawBody: RAW_BODY }), false);
  });

  test("short signature returns false instead of throwing", () => {
    assert.equal(verifySignature(makeReq("sha256=abc123")), false);
  });

  test("malformed signature returns false instead of throwing", () => {
    assert.equal(verifySignature(makeReq("not-a-signature-at-all")), false);
    assert.equal(verifySignature(makeReq("")), false);
  });

  test("correct-length but wrong-content signature fails", () => {
    const wrong = "sha256=" + "0".repeat(64);
    assert.notEqual(wrong, sign(RAW_BODY));
    assert.equal(wrong.length, sign(RAW_BODY).length);
    assert.equal(verifySignature(makeReq(wrong)), false);
  });

  test("signature for a different body fails", () => {
    const otherBody = Buffer.from(JSON.stringify({ action: "closed" }));
    assert.equal(verifySignature(makeReq(sign(otherBody))), false);
  });
});

describe("handleWebhook ping", () => {
  // Minimal fake response object that records what the handler replies.
  function makeRes() {
    const res = { statusCode: null, body: null };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.send = (body) => {
      res.body = body;
      return res;
    };
    return res;
  }

  function makePingReq(secret) {
    const body = Buffer.from(
      JSON.stringify({ zen: "Keep it logically awesome.", hook_id: 123456 })
    );
    return {
      headers: {
        "x-hub-signature-256": sign(body, secret),
        "x-github-event": "ping",
      },
      rawBody: body,
      body: JSON.parse(body.toString()),
    };
  }

  test("signed ping is answered 200 pong", async () => {
    const res = makeRes();
    await handleWebhook(makePingReq(process.env.GITHUB_WEBHOOK_SECRET), res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, "pong");
  });

  test("ping with a bad signature is rejected 401", async () => {
    const res = makeRes();
    await handleWebhook(makePingReq("a-different-secret"), res);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body, "Unauthorized");
  });

  test("other non-PR events are still ignored, not reviewed", async () => {
    const body = Buffer.from(JSON.stringify({ action: "opened" }));
    const req = {
      headers: {
        "x-hub-signature-256": sign(body),
        "x-github-event": "issues",
      },
      rawBody: body,
      body: JSON.parse(body.toString()),
    };
    const res = makeRes();
    await handleWebhook(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, "Event ignored");
  });
});
