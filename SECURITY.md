# Security

## Report a problem

Please do not open a public issue for a security problem.

Report it in private with [this form](https://github.com/ryanlawyer/wedding-gazette/security/advisories/new). You can also open the repository's **Security** tab and choose **Report a vulnerability**. Say what you found, how to reproduce it, and what it lets someone do.

If the form is not available, open an issue titled "Security contact wanted" with no details in it. The owner will answer with a private way to send the report.

This is a one-person project. Expect a first answer within a week.

## What is covered

The code in this repository: the editor, the sign-in, the Claude connector, the PDF export and the public web edition under `/read`.

## If you run your own copy

- Set a long `EDITOR_PASSPHRASE`. It is the only thing between the internet and your editor.
- Generate your own `SESSION_SECRET`, `SETTINGS_ENCRYPTION_KEY` and `MCP_TOKEN_SECRET`. Never reuse the values from `.env.example`.
- Keep `.env` out of git.
