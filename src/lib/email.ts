// Transactional emails through Resend (https://resend.com). Without RESEND_API_KEY
// and EMAIL_FROM nothing is sent and the subject is logged instead.
import "server-only";
import { formatPrice } from "./courses";
import { getSettings } from "./settings";

export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Sends one email. Never throws: a failed email must not break an order or a certificate. */
async function send(to: string, subject: string, lines: string[], button?: { label: string; url: string }, replyTo?: string) {
  if (!isEmailConfigured()) {
    console.log(`[email not configured] "${subject}"`);
    return false;
  }
  try {
    const { supportEmail } = await getSettings();
    const reply = replyTo ?? supportEmail;
    const text = [...lines, button ? `${button.label}: ${button.url}` : ""].filter(Boolean).join("\n\n");
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a;line-height:1.5">
<p style="font-size:20px;font-weight:bold;color:#0b1a4a">CompassCEU</p>
${lines.map((l) => `<p>${esc(l).replace(/\n/g, "<br>")}</p>`).join("\n")}
${button ? `<p><a href="${esc(button.url)}" style="display:inline-block;background:#0b1a4a;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${esc(button.label)}</a></p>` : ""}
</div>`;
    const res = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to,
        subject: subject.replace(/[\r\n]+/g, " "),
        text,
        html,
        ...(reply ? { reply_to: reply } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("[email]", res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error("[email]", e instanceof Error ? e.message : e);
    return false;
  }
}

export function sendWelcome(to: string, name: string, origin: string) {
  return send(
    to,
    "Welcome to CompassCEU",
    [`Hi ${name || "there"},`, "Your account is ready. Browse the courses for your profession and learn at your own pace."],
    { label: "Browse courses", url: `${origin}/courses` },
  );
}

export function sendReceipt(
  to: string,
  order: { id: string; items: { title: string; cents: number }[]; amount_cents: number; provider: string },
  origin: string,
) {
  return send(
    to,
    "Your CompassCEU order",
    [
      "Thank you for your order.",
      order.items.map((i) => `${i.title}: ${formatPrice(i.cents / 100)}`).join("\n"),
      `Total: ${formatPrice(order.amount_cents / 100)} USD${order.provider === "test" ? " (test order, no card was charged)" : ""}`,
      `Order no. ${order.id}`,
    ],
    { label: "Go to My Courses", url: `${origin}/dashboard` },
  );
}

export function sendCertificate(to: string, name: string, courseTitle: string, certId: string, origin: string) {
  return send(
    to,
    `Your certificate: ${courseTitle}`,
    [
      `Congratulations, ${name}!`,
      `You completed ${courseTitle}. Your certificate ID is ${certId}.`,
      "Keep your certificate for at least 4 years in case your board audits your renewal.",
    ],
    { label: "View certificate", url: `${origin}/certificates/${certId}` },
  );
}

export async function sendContactNotice(m: { name: string; email: string; message: string }) {
  const { supportEmail } = await getSettings();
  if (!supportEmail) return false;
  return send(supportEmail, `Website message from ${m.name}`, [`${m.name} <${m.email}> wrote:`, m.message], undefined, m.email);
}
