# Security

## Report a problem

Please do not open a public issue for a security problem.

Report it in private: open the repository's **Security** tab and choose **Report a vulnerability**. Say what you found, how to reproduce it, and what it lets someone do.

This is a one-person project. Expect a first answer within a week.

## What is covered

The code in this repository: the editor, the sign-in, the Claude connector, the PDF export and the public web edition under `/read`.

## If you run your own copy

- Set a long `EDITOR_PASSPHRASE`. It is the only thing between the internet and your editor.
- Generate your own `SESSION_SECRET`, `SETTINGS_ENCRYPTION_KEY` and `MCP_TOKEN_SECRET`. Never reuse the values from `.env.example`.
- Keep `.env` out of git.
