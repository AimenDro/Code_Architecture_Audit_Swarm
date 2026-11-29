# Deployment

The app is a plain Node.js + Express server (`src/index.js`). It listens on
`process.env.PORT` (default `3000`), serves a health check at `GET /`, and
receives GitHub webhooks at `POST /webhook`. Deploy it to Railway or Render —
both are covered below. Nothing here needs a build step: the start command
is `npm start` (`node src/index.js`).

## Before you deploy

1. Register the GitHub App first (see the README, "Setup & Installation"
   step 2) so you have these values ready:
   - `GITHUB_APP_ID`
   - `GITHUB_WEBHOOK_SECRET`
   - The private key, downloaded as `private-key.pem`
   - `OPENAI_API_KEY` from [platform.openai.com](https://platform.openai.com)
2. Note the webhook secret — you will enter the same value in the GitHub
   App settings and in the hosting dashboard.

## Environment variables

Set all of these in the hosting dashboard. Never commit them — `.env` is
in `.gitignore`.

| Variable | Value |
|---|---|
| `GITHUB_APP_ID` | Your GitHub App ID |
| `GITHUB_PRIVATE_KEY_PATH` | Path to `private-key.pem` on the server (see the note below) |
| `GITHUB_WEBHOOK_SECRET` | The webhook secret from the GitHub App settings |
| `OPENAI_API_KEY` | Your OpenAI API key |
| `PORT` | Set by Railway/Render automatically — do not hardcode it |

> The app reads the private key from a **file** (`fs.readFileSync` on
> `GITHUB_PRIVATE_KEY_PATH`). Pasting the key into a plain environment
> variable will not work. On Railway, add `private-key.pem` as a secret
> file / volume and point the variable at that path. On Render, use a
> Secret File with the same mount path. Keep the key out of the repo —
> `*.pem` is in `.gitignore`.

## Railway

1. Create a Railway account and a new project.
2. Choose **Deploy from GitHub repo** and select
   `AimenDro/Code_Architecture_Audit_Swarm`.
3. Railway detects Node.js automatically. Set the start command to
   `npm start`.
4. In the service **Variables** tab, add every variable from the table
   above. Add `private-key.pem` as a secret file and set
   `GITHUB_PRIVATE_KEY_PATH` to its path.
5. Deploy. Railway gives you a public URL like
   `https://<service>.up.railway.app`.
6. Open `https://<service>.up.railway.app/` — it must return
   `AI Code Reviewer is running ✅`.
7. In the GitHub App settings, set the **Webhook URL** to
   `https://<service>.up.railway.app/webhook`.

## Render

1. Create a Render account and a new **Web Service**.
2. Choose **Build and deploy from a Git repository** and connect
   `AimenDro/Code_Architecture_Audit_Swarm`.
3. Set the runtime to **Node**, the build command to `npm install` and
   the start command to `npm start`.
4. In **Environment**, add every variable from the table above. Add
   `private-key.pem` as a **Secret File** and set
   `GITHUB_PRIVATE_KEY_PATH` to its path.
5. Deploy. Render gives you a public URL like
   `https://<service>.onrender.com`.
6. Open `https://<service>.onrender.com/` — it must return
   `AI Code Reviewer is running ✅`.
7. In the GitHub App settings, set the **Webhook URL** to
   `https://<service>.onrender.com/webhook`.

> Render's free tier spins the service down after inactivity, so the
> first webhook after a quiet period can be slow. If a review seems
> delayed, open the health-check URL first to wake the service up.

## Verify with a test PR

1. Install the GitHub App on a test repository (not a real project repo).
2. Open a pull request there that changes one file — for example, add a
   line with a hardcoded API key.
3. The bot should post an inline review comment on the changed line
   within a minute. See `docs/EXAMPLE.md` for what a review looks like.
4. If nothing appears, check the hosting logs for `Invalid webhook
   signature` (the webhook secret does not match) or `Error during
   review` (OpenAI or GitHub API problem), and confirm the webhook URL
   in the GitHub App settings ends in `/webhook`.

## Updating a deploy

Push to `main` and Railway/Render redeploy automatically. No extra step
is needed. After a redeploy, re-check `GET /` before testing a PR.
