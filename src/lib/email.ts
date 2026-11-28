/**
 * Minimal transactional email sender.
 *
 * Uses the Resend HTTP API when RESEND_API_KEY is set (no SDK needed).
 * Without it, emails are logged to the server console so flows such as
 * "Forgot password" still work in local development.
 */

type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

/**
 * EMAIL_MODE=sandbox (default) — emails are written to the server log only.
 * EMAIL_MODE=live — sent through Resend (needs RESEND_API_KEY).
 */
export function emailSandbox() {
  return (process.env.EMAIL_MODE || "sandbox").toLowerCase() !== "live";
}

export function emailConfigured() {
  return !emailSandbox() && Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail({ to, subject, html, text }: Email) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "B&A Beauty <onboarding@resend.dev>";

  if (emailSandbox() || !apiKey) {
    console.info(
      `[email:${emailSandbox() ? "sandbox" : "not-configured"}] To: ${to}\nSubject: ${subject}\n${text}\n(Set EMAIL_MODE=live and RESEND_API_KEY to send real emails.)`
    );
    return { ok: false as const, skipped: true as const };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, html, text }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`[email] send failed (${res.status}): ${detail}`);
    return { ok: false as const, skipped: false as const };
  }
  return { ok: true as const };
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Simple branded HTML wrapper. `paragraphs` are plain text. */
export function brandedEmail(opts: {
  heading: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
}) {
  const body = opts.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;color:#3d3533;font-size:15px;line-height:1.6">${escapeHtml(p)}</p>`
    )
    .join("");
  const cta = opts.cta
    ? `<p style="margin:24px 0"><a href="${escapeHtml(opts.cta.url)}" style="background:#1a1615;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600;font-size:14px">${escapeHtml(opts.cta.label)}</a></p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#fff8f6;font-family:Helvetica,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#85513f;font-weight:700;margin:0 0 8px">B&amp;A Beauty</p>
<h1 style="font-family:Georgia,serif;font-size:26px;color:#1a1615;margin:0 0 18px">${escapeHtml(opts.heading)}</h1>
${body}${cta}
<p style="margin-top:32px;font-size:12px;color:#7a706b">Beauty, beautifully curated.</p>
</div></body></html>`;
  const text = [
    opts.heading,
    "",
    ...opts.paragraphs,
    ...(opts.cta ? ["", `${opts.cta.label}: ${opts.cta.url}`] : []),
  ].join("\n");
  return { html, text };
}
