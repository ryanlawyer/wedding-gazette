import { isLoopbackRedirect } from './config'
import type { AuthorizeParams } from './authorizeParams'

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// The desk look (see globals.css) as a few inline rules: this page is a plain route response, outside the app layout.
const CSS = `
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#ede8dd;color:#17150f;font-family:"Libre Franklin",system-ui,sans-serif}
main{width:440px;max-width:100%;background:#f7f4ec;border:1px solid #17150f;box-shadow:0 16px 36px rgba(40,34,22,.16);padding:36px 40px;display:flex;flex-direction:column;gap:18px}
header{text-align:center;padding-bottom:14px;border-bottom:3px solid #17150f;box-shadow:0 3px 0 #f7f4ec,0 4px 0 #17150f}
h1{margin:0;font-family:Georgia,"Times New Roman",serif;font-size:36px;line-height:1;letter-spacing:-.01em}
.eyebrow{display:block;margin-top:8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6b6457}
p{margin:0;font-size:14px;line-height:1.5;color:#3e392f}
form{display:flex;flex-direction:column;gap:18px}
label{display:flex;flex-direction:column;gap:6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#3e392f}
input[type=password]{min-height:44px;padding:0 12px;font-size:16px;border:1px solid #bfb8a9;background:#fffdf8;color:#17150f}
button{min-height:46px;font-size:15px;font-weight:600;border:1px solid #7e1a14;background:#a3231b;color:#fff;cursor:pointer}
button:hover{background:#7e1a14}
:focus-visible{outline:2px solid #17150f;outline-offset:2px}
.error{color:#8c1f17;background:#f5deda;padding:8px 10px}
.small{font-size:12px;color:#6b6457;text-align:center}
`

function shell(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title><style>${CSS}</style></head>`
    + `<body><main><header><h1>The Gazette</h1><span class="eyebrow">Editor&rsquo;s desk &middot; Staff only</span></header>${body}</main></body></html>`
}

export const errorPage = (message: string): string => shell('Connector sign-in', `<p class="error" role="alert">${escapeHtml(message)}</p>`)

const hidden = (name: string, value: string) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`

/** Who receives the code: Claude Code on this computer for a loopback redirect, else the redirect's host (claude.ai). */
const recipient = (redirectUri: string): string =>
  isLoopbackRedirect(redirectUri) ? 'Claude Code on this computer (localhost)' : new URL(redirectUri).host

/** The passphrase form. It names the host that will receive the sign-in, as the MCP spec asks. */
export function signInPage(p: AuthorizeParams, error?: string): string {
  const host = escapeHtml(recipient(p.redirectUri))
  return shell('Connect Claude to the Gazette desk', `
<p><strong>Connect Claude to the Gazette desk.</strong> Signing in lets <strong>${host}</strong> read and work on your papers.</p>
<form method="post" action="/oauth/authorize">
${hidden('response_type', 'code')}${hidden('client_id', p.clientId)}${hidden('redirect_uri', p.redirectUri)}
${hidden('code_challenge', p.codeChallenge)}${hidden('code_challenge_method', 'S256')}${hidden('state', p.state)}
<label for="passphrase">Editor passphrase
<input id="passphrase" name="passphrase" type="password" autocomplete="current-password" autofocus required maxlength="200"></label>
${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ''}
<button type="submit">Connect Claude</button>
</form>
<p class="small">You will be sent back to ${host}. Only sign in if you started this from Claude.</p>`)
}
