// Transactional email for password resets.
//
// Both providers are plain HTTP APIs called with fetch, so there is no extra
// dependency and no SMTP socket to keep alive from a Next.js route handler.
// Either one works — the first fully configured block below is used:
//
//   Mailjet:
//     MAILJET_API_KEY     - "API Key" (public) from Mailjet → API Key Management
//     MAILJET_SECRET_KEY  - "Secret Key" from the same screen
//
//   Brevo:
//     BREVO_API_KEY       - from Brevo → Settings → SMTP & API → API Keys (xkeysib-…)
//
// Both need, in either case:
//   MAIL_FROM_EMAIL  - a sender address verified/validated at the provider
//   MAIL_FROM_NAME   - optional display name, defaults to the app name
//
// With neither provider configured the app still works: the reset link is
// written to the server console so a reset can be completed locally.

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email'
const MAILJET_ENDPOINT = 'https://api.mailjet.com/v3.1/send'
const SUBJECT = 'Reset your Facility Services password'

export interface ResetEmailInput {
  to: string
  name: string
  resetUrl: string
  expiresInMinutes: number
}

export interface SendResult {
  sent: boolean
  error?: string
  /** Provider-side id for the accepted message, when the provider returns one. */
  messageId?: string
}

type Provider = 'mailjet' | 'brevo'

function activeProvider(): Provider | null {
  if (!process.env.MAIL_FROM_EMAIL) return null
  if (process.env.MAILJET_API_KEY && process.env.MAILJET_SECRET_KEY) return 'mailjet'
  if (process.env.BREVO_API_KEY) return 'brevo'
  return null
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function resetEmailHtml({ name, resetUrl, expiresInMinutes }: ResetEmailInput): string {
  const safeName = escapeHtml(name.split(' ')[0] || name)
  const safeUrl = escapeHtml(resetUrl)
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f4f6f5;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#1f2937;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
      <div style="height:6px;background:linear-gradient(90deg,#166534,#facc15,#166534);"></div>
      <div style="padding:28px 28px 8px;">
        <p style="margin:0 0 4px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#15803d;font-weight:600;">
          Cavite State University &middot; General Services Office
        </p>
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;color:#111827;">Reset your password</h1>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
          We received a request to reset the password for your Facility Services account.
          Click the button below to choose a new one.
        </p>
        <p style="margin:0 0 24px;">
          <a href="${safeUrl}"
             style="display:inline-block;background:#166534;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:8px;">
            Reset password
          </a>
        </p>
        <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#4b5563;">
          This link can be used once and expires in ${expiresInMinutes} minutes.
        </p>
        <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#4b5563;">
          If the button does not work, copy this address into your browser:<br />
          <a href="${safeUrl}" style="color:#166534;word-break:break-all;">${safeUrl}</a>
        </p>
        <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#4b5563;">
          If you did not request this, you can safely ignore this email — your
          password will not change.
        </p>
      </div>
      <div style="padding:16px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">
        &copy; 2026 Cavite State University
      </div>
    </div>
  </body>
</html>`
}

function resetEmailText({ name, resetUrl, expiresInMinutes }: ResetEmailInput): string {
  return [
    `Hi ${name.split(' ')[0] || name},`,
    '',
    'We received a request to reset the password for your Facility Services account.',
    `Open this link to choose a new password (valid once, expires in ${expiresInMinutes} minutes):`,
    '',
    resetUrl,
    '',
    'If you did not request this, you can safely ignore this email — your password will not change.',
    '',
    'Cavite State University - General Services Office'
  ].join('\n')
}

async function sendViaMailjet(input: ResetEmailInput): Promise<SendResult> {
  const publicKey = process.env.MAILJET_API_KEY as string
  const secretKey = process.env.MAILJET_SECRET_KEY as string
  const fromEmail = process.env.MAIL_FROM_EMAIL as string
  const fromName = process.env.MAIL_FROM_NAME || 'CvSU Facility Services'

  try {
    const response = await fetch(MAILJET_ENDPOINT, {
      method: 'POST',
      headers: {
        // Mailjet authenticates with HTTP Basic: public key : secret key
        authorization: `Basic ${Buffer.from(`${publicKey}:${secretKey}`).toString('base64')}`,
        'content-type': 'application/json',
        accept: 'application/json'
      },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: fromEmail, Name: fromName },
            To: [{ Email: input.to, Name: input.name }],
            Subject: SUBJECT,
            HTMLPart: resetEmailHtml(input),
            TextPart: resetEmailText(input)
          }
        ]
      })
    })

    const body = await response.text()

    if (!response.ok) {
      console.error('[email] Mailjet rejected the message:', response.status, body)
      return { sent: false, error: `provider-${response.status}` }
    }

    // HTTP 200 does not guarantee delivery: Mailjet reports per-message status.
    let messageId: string | undefined
    try {
      const parsed = JSON.parse(body) as {
        Messages?: { Status?: string; Errors?: unknown; To?: { MessageID?: string | number }[] }[]
      }
      const message = parsed.Messages?.[0]
      if (message && message.Status !== 'success') {
        console.error('[email] Mailjet did not accept the message:', body)
        return { sent: false, error: `provider-${message.Status || 'rejected'}` }
      }
      const id = message?.To?.[0]?.MessageID
      if (id !== undefined) messageId = String(id)
    } catch {
      // Unparseable body on a 2xx: assume accepted rather than fail the user.
    }

    // Accepted is not the same as delivered. Name the message id in the log so
    // a send in production can be traced, and so a silent acceptance cannot be
    // mistaken for a send that never happened.
    console.info(
      `[email] Mailjet accepted the reset email for ${input.to}` +
        (messageId ? ` (message ${messageId}).` : '.')
    )

    return { sent: true, messageId }
  } catch (error) {
    console.error('[email] Failed to reach Mailjet:', error)
    return { sent: false, error: 'network' }
  }
}

async function sendViaBrevo(input: ResetEmailInput): Promise<SendResult> {
  const apiKey = process.env.BREVO_API_KEY as string
  const fromEmail = process.env.MAIL_FROM_EMAIL as string
  const fromName = process.env.MAIL_FROM_NAME || 'CvSU Facility Services'

  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'content-type': 'application/json',
        accept: 'application/json'
      },
      body: JSON.stringify({
        sender: { email: fromEmail, name: fromName },
        to: [{ email: input.to, name: input.name }],
        subject: SUBJECT,
        htmlContent: resetEmailHtml(input),
        textContent: resetEmailText(input)
      })
    })

    if (!response.ok) {
      const detail = await response.text()
      console.error('[email] Brevo rejected the message:', response.status, detail)
      return { sent: false, error: `provider-${response.status}` }
    }

    const accepted = (await response.json().catch(() => ({}))) as { messageId?: string }
    console.info(
      `[email] Brevo accepted the reset email for ${input.to}` +
        (accepted.messageId ? ` (message ${accepted.messageId}).` : '.')
    )

    return { sent: true, messageId: accepted.messageId }
  } catch (error) {
    console.error('[email] Failed to reach Brevo:', error)
    return { sent: false, error: 'network' }
  }
}

export async function sendPasswordResetEmail(input: ResetEmailInput): Promise<SendResult> {
  const provider = activeProvider()

  if (!provider) {
    // Local/demo mode: make the link reachable without any mail account.
    console.warn(
      '[email] No mail provider configured — password reset email NOT sent.\n' +
        '[email] Set MAIL_FROM_EMAIL plus MAILJET_API_KEY + MAILJET_SECRET_KEY (or BREVO_API_KEY).\n' +
        `[email] Reset link for ${input.to}: ${input.resetUrl}`
    )
    return { sent: false, error: 'email-not-configured' }
  }

  return provider === 'mailjet' ? sendViaMailjet(input) : sendViaBrevo(input)
}
