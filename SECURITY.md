# Security Policy

## Secrets — what must never be committed

This app cannot work without secrets, and none of them belong in git:

| Secret | Where it lives | Why it is sensitive |
|---|---|---|
| `private-key.pem` | Project root locally; a secret file on Railway/Render | It authenticates the GitHub App. Anyone with it can act as the app on every repository it is installed on. |
| `GITHUB_WEBHOOK_SECRET` | `.env` locally; env vars on Railway/Render | It proves a webhook really came from GitHub. Anyone with it can forge webhook requests to the server. |
| `OPENAI_API_KEY` | `.env` locally; env vars on Railway/Render | It bills the OpenAI account. Anyone with it can spend the account's quota. |
| `GITHUB_APP_ID` | `.env` / env vars | Not secret by itself, but keep it with the other credentials. |

`.gitignore` already covers `.env` and `*.pem`, and `node_modules/`. Before
every commit, run `git status` and check that no `.env`, `*.pem` or log
file is listed. The setup in `README.md` and `docs/DEPLOYMENT.md` uses
secret files / dashboard variables on Railway and Render for the same
reason — never paste a key into code, a README, an issue, or a PR.

## If a secret leaks

Act in this order. Do not just delete the file from the repo — git history
keeps it.

1. **Revoke it first, clean up second.** A leaked secret stays valid
   until it is revoked, even after you delete it from the code.
2. **Webhook secret:** in the GitHub App settings, generate a new
   webhook secret. Update `GITHUB_WEBHOOK_SECRET` in `.env` and in the
   Railway/Render dashboard, then redeploy. Old webhooks signed with
   the leaked secret will then fail verification (`401 Unauthorized`),
   which is the correct behaviour.
3. **OpenAI key:** revoke the key at
   [platform.openai.com/api-keys](https://platform.openai.com/api-keys),
   create a new one, update `OPENAI_API_KEY` everywhere it is set, and
   redeploy. Check the OpenAI usage dashboard for unexpected spend.
4. **Private key:** in the GitHub App settings, delete the compromised
   private key and generate a new one. Save it as `private-key.pem`
   (locally) and as a secret file (Railway/Render), update
   `GITHUB_PRIVATE_KEY_PATH` if the path changed, and redeploy. Until
   the old key is deleted in the GitHub App settings, it can still be
   used — deleting it from your machine is not enough.
5. **Purge it from git history.** If the secret was ever committed, use
   `git filter-repo` (or BFG Repo-Cleaner) to remove it from every
   commit, then force-push the cleaned history and tell anyone who
   cloned the repo to re-clone. Deleting the file in a new commit does
   not remove it from earlier commits.
6. **Check for abuse.** Look at the hosting logs for unexpected webhook
   calls, and at the GitHub App's installation list for repositories
   you do not recognise.

## Reporting a security issue

Do **not** open a public GitHub issue for a security problem — that
would tell everyone about it before it is fixed.

Instead, email the maintainer (see the profile at
[github.com/AimenDro](https://github.com/AimenDro)) with:

- What the issue is and where it is (file and line, if you know it)
- How it can be reproduced, with as little detail as needed
- Whether you believe any secret has already been exposed

You will get a reply within a few days. Once the fix is released, the
issue can be discussed publicly.
