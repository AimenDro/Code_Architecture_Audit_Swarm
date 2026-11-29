# Example Review — Before / After

This is a realistic end-to-end example of what the bot does. The code below is
**illustrative sample code written for this document** — it is not from a real
repository, and the API key in it is fake. It shows the exact shape of the
review the bot posts, because the comment format below is copied from
`src/github.js` (`postReviewComments`).

## 1. The PR diff (before)

A developer opens a PR adding a login route. The changed file is
`src/routes/login.js`:

```js
// src/routes/login.js
const express = require("express");
const apiKey = "sk-fake1234567890abcdef";          // line 3
const router = express.Router();

router.get("/user", (req, res) => {                 // line 6
  const query = `SELECT * FROM users WHERE id = ${req.query.id}`;
  db.query(query, (err, rows) => {
    res.json(rows);
  });
});

module.exports = router;
```

## 2. What GPT-4o returns

`src/openai.js` sends the diff to GPT-4o (`temperature: 0.2`,
`max_tokens: 2000`) and asks for a JSON array only, with `file`, `line`,
`issue` and `suggestion` per item. For this diff it returns:

```json
[
  {
    "file": "src/routes/login.js",
    "line": 3,
    "issue": "Hardcoded API key exposed in source code; anyone with repo access can steal it.",
    "suggestion": "Move the key to an environment variable and access it via process.env.API_KEY. Rotate the exposed key immediately."
  },
  {
    "file": "src/routes/login.js",
    "line": 6,
    "issue": "SQL injection vulnerability: user input from req.query.id is interpolated directly into the SQL string.",
    "suggestion": "Use a parameterised query, e.g. db.query('SELECT * FROM users WHERE id = ?', [req.query.id]), and validate that id is a number first."
  }
]
```

## 3. The exact inline comments the bot posts

`src/github.js` formats each item as
`` 🤖 **AI Review** / **Issue:** … / **Suggestion:** … `` and posts them with
`pulls.createReview` (`event: "COMMENT"` — the bot comments, it never
approves or rejects the PR).

**Comment 1 — on `src/routes/login.js:3`:**

> 🤖 **AI Review**
>
> **Issue:** Hardcoded API key exposed in source code; anyone with repo access can steal it.
>
> **Suggestion:** Move the key to an environment variable and access it via process.env.API_KEY. Rotate the exposed key immediately.

**Comment 2 — on `src/routes/login.js:6`:**

> 🤖 **AI Review**
>
> **Issue:** SQL injection vulnerability: user input from req.query.id is interpolated directly into the SQL string.
>
> **Suggestion:** Use a parameterised query, e.g. db.query('SELECT * FROM users WHERE id = ?', [req.query.id]), and validate that id is a number first.

## 4. The fixed code (after)

The developer applies the suggestions and pushes a new commit, which triggers
a fresh review:

```js
// src/routes/login.js
const express = require("express");
const apiKey = process.env.API_KEY;                 // line 3 — secret now in .env
const router = express.Router();

router.get("/user", (req, res) => {                 // line 6
  const userId = Number(req.query.id);
  if (!Number.isInteger(userId)) {
    return res.status(400).json({ error: "Invalid user id" });
  }
  db.query("SELECT * FROM users WHERE id = ?", [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: "Database error" });
    res.json(rows);
  });
});

module.exports = router;
```

On the new push GPT-4o finds no real issues and returns `[]`, so the bot
logs `No issues found by AI — PR looks good!` and posts nothing.

## 5. Sample webhook payload (summary)

When the PR is opened, GitHub POSTs to `/webhook`. The bot only acts on
`pull_request` events with action `opened` or `synchronize`; anything else
gets `200 — Event ignored`.

**Headers (the ones the bot reads):**

| Header | Example value |
| --- | --- |
| `X-GitHub-Event` | `pull_request` |
| `X-Hub-Signature-256` | `sha256=<hmac of the raw body, using GITHUB_WEBHOOK_SECRET>` |
| `Content-Type` | `application/json` |

**Body (abridged — only the fields the bot uses):**

```json
{
  "action": "opened",
  "installation": { "id": 12345678 },
  "repository": {
    "name": "example-app",
    "owner": { "login": "AimenDro" }
  },
  "pull_request": {
    "number": 42,
    "base": { "ref": "main" },
    "head": { "ref": "add-login-route", "sha": "abc1234def5678…" }
  }
}
```

Flow for this payload: signature verified → `200 "Review in progress"`
replied immediately → diff fetched for PR #42 via `pulls.listFiles` →
diff sent to GPT-4o → 2 comments posted inline on commit `abc1234…`.
