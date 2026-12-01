# 🤖 AI Code Reviewer — GitHub Bot

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![OpenAI GPT-4o](https://img.shields.io/badge/OpenAI-GPT--4o-412991?logo=openai&logoColor=white)](https://platform.openai.com/)
[![Octokit](https://img.shields.io/badge/Octokit-GitHub%20API-181717?logo=github&logoColor=white)](https://github.com/octokit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A GitHub App that automatically reviews Pull Requests using GPT-4o. When a developer opens or updates a PR, the bot fetches the diff, sends it to OpenAI, and posts inline review comments pointing out bugs, security issues, and bad practices — just like a senior engineer would.

> See a realistic review in [docs/EXAMPLE.md](docs/EXAMPLE.md) — a vulnerable snippet, the exact comment the bot posts, and the fixed code.

---

## ✨ Features

- Automatically triggers on every new or updated Pull Request (`opened` and `synchronize` events)
- Posts **inline comments** on the exact lines with issues found, via GitHub's Pull Request Review API
- Detects bugs, security vulnerabilities, performance problems, and bad practices
- Verifies every webhook with GitHub's HMAC-SHA256 signature (`X-Hub-Signature-256`) before acting
- Asks GPT-4o for structured JSON only (`file`, `line`, `issue`, `suggestion`) — no free-form replies to parse
- Replies to GitHub immediately (`200 — Review in progress`) so the webhook never times out, then reviews in the background
- Easy to install on any repository

---

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 18+ |
| Web server | Express 5 — webhook endpoint + health check |
| GitHub API | Octokit (`@octokit/rest`, `@octokit/auth-app`) — GitHub App JWT auth |
| AI review engine | OpenAI GPT-4o (`temperature: 0.2`, `max_tokens: 2000`) |
| Config | `dotenv` — credentials live only in `.env`, never in git |

---

## 🚀 How It Works

```
Dev opens / updates a PR
  → GitHub fires a pull_request webhook to POST /webhook
  → Server verifies the HMAC-SHA256 signature (Node built-in crypto)
  → Server replies 200 immediately, then:
      1. Fetches the PR diff via Octokit (pulls.listFiles)
      2. Sends the diff to GPT-4o, which returns a JSON array of issues
      3. Posts each issue as an inline comment via pulls.createReview
         (event: COMMENT — it comments, it never approves or rejects)
```

A health check is available at `GET /` — it returns `AI Code Reviewer is running ✅`, useful to confirm a deploy is up.

---

## ⚙️ Setup & Installation

### 1. Clone the repo

```bash
git clone https://github.com/AimenDro/Code_Architecture_Audit_Swarm.git
cd Code_Architecture_Audit_Swarm
npm install
```

### 2. Register a GitHub App

1. Go to GitHub → **Settings → Developer Settings → GitHub Apps → New GitHub App**.
2. Set the **Webhook URL** to your deployed server URL + `/webhook` (for local testing, use your ngrok URL — see step 4).
3. Set a **Webhook secret** and save it — you will need it for `GITHUB_WEBHOOK_SECRET`.
4. Permissions needed:
   - **Pull requests** — Read & Write (to post review comments)
   - **Contents** — Read (to read the PR diff)
5. Subscribe to the **Pull request** event.
6. Download the private key and save it as `private-key.pem` in the project root.

> 🔒 **Security:** `private-key.pem` and `.env` are already in `.gitignore` and are **never committed**. If a private key is ever pushed by accident, revoke it in the GitHub App settings and generate a new one immediately.

### 3. Configure environment variables

```bash
cp .env.example .env
```

Fill in your `.env`:

| Variable | What it is |
| --- | --- |
| `GITHUB_APP_ID` | Your GitHub App ID (from the App settings page) |
| `GITHUB_PRIVATE_KEY_PATH` | Path to the private key, e.g. `private-key.pem` |
| `GITHUB_WEBHOOK_SECRET` | The webhook secret you set when creating the App |
| `OPENAI_API_KEY` | Your OpenAI API key (from platform.openai.com) |
| `PORT` | Server port (default `3000`) |

### 4. Run locally (with ngrok for testing)

```bash
# Terminal 1 — start the server
npm start

# Terminal 2 — expose your local server to GitHub
ngrok http 3000
```

Use the ngrok URL (e.g. `https://xxxx.ngrok-free.app/webhook`) as your GitHub App webhook URL. Then open or update a PR in a repo where the App is installed and watch the review comments appear.

For development with auto-restart on file changes:

```bash
npm run dev
```

### 5. Deploy to production

Deploy to [Railway](https://railway.app) or [Render](https://render.com) (both have a free tier):

1. Connect this repository and deploy.
2. Set the environment variables from step 3 in the hosting dashboard — do **not** commit `.env` or `private-key.pem`. The app reads the key from a file (`GITHUB_PRIVATE_KEY_PATH`), so provide `private-key.pem` as a secret file mounted at a known path and point `GITHUB_PRIVATE_KEY_PATH` at it — pasting the key into a plain environment variable will not work, the code cannot read it from there.
3. Update your GitHub App webhook URL to `https://<your-deployed-url>/webhook`.
4. Check `GET /` on the deployed URL — it should return `AI Code Reviewer is running ✅`.

---

## 📸 Example Review

When a PR is opened, the bot posts comments like this:

> 🤖 **AI Review**
>
> **Issue:** Hardcoded API key exposed in source code.
>
> **Suggestion:** Move the key to an environment variable and access it via `process.env.API_KEY`.

A full before/after example — vulnerable code, the exact inline comments, and the fixed code — is in [docs/EXAMPLE.md](docs/EXAMPLE.md).

---

## 🧰 Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| `401 Unauthorized` in GitHub's webhook deliveries | The webhook secret in `.env` (`GITHUB_WEBHOOK_SECRET`) does not match the secret in the GitHub App settings. Copy it again exactly, restart the server, and use **Redeliver** in GitHub → App settings → Advanced → Recent Deliveries. |
| Webhook delivered but no comments appear | Check the server logs. The bot only acts on `pull_request` events with action `opened` or `synchronize`; anything else is logged as `Event ignored`. Also check that the App is installed on the repository. |
| GitHub sends a `ping` when the webhook is saved | That is the handshake, not an error: the bot verifies the signature, answers `200 pong`, and logs `GitHub ping received`. If the ping delivery shows `401`, the webhook secret is wrong — see the first row. |
| `No diff found — skipping review` | The PR has no text changes (e.g. binary-only changes). Nothing to review. |
| `Failed to parse AI response as JSON` | GPT-4o returned something that is not valid JSON. The bot logs the raw response and skips posting — it never posts a broken comment. Retry by pushing a new commit to the PR. |
| `No issues found by AI — PR looks good!` | GPT-4o returned an empty array. That is a pass, not an error. |
| Review fails when a PR opens (`ENOENT` / cannot read key) | Check that `GITHUB_PRIVATE_KEY_PATH` points to a real `private-key.pem` file and that all variables in `.env.example` are set. The key file is read on the first PR, so a missing key only fails when a review runs. |
| ngrok URL changed | Free ngrok URLs change on restart. Update the webhook URL in the GitHub App settings every time you restart ngrok. |

---

## 📄 License

MIT — see [LICENSE](LICENSE).
