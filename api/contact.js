/**
 * Vercel serverless contact endpoint.
 *
 * Required environment variables for email delivery:
 *   RESEND_API_KEY   API key from resend.com
 *   CONTACT_TO       recipient address (defaults to biourja.ops@biourja.com)
 *   CONTACT_FROM     verified sender, e.g. "Westplains Agro <website@westplainsagro.in>"
 *
 * Alternative: set CONTACT_WEBHOOK_URL to forward the enquiry as JSON to a CRM
 * or automation platform. The endpoint never stores submissions on disk.
 */

const ALLOWED = {
  "agri-buy": "Agri commodities — buying",
  "agri-sell": "Agri commodities — supplying",
  export: "Export or logistics partnership",
  digital: "Westplains Digital — YouTube growth",
  other: "Other",
};

const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 5;
const hits = new Map();

function clean(value, max = 500) {
  return String(value || "")
    .replace(/[\r\n]+/g, " ")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, max);
}

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

async function readBody(request) {
  const type = request.headers.get("content-type") || "";
  const raw = await request.text();
  if (type.includes("application/json")) {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return Object.fromEntries(new URLSearchParams(raw));
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return json(405, { ok: false, message: "This endpoint accepts POST requests only." });
  }

  const data = await readBody(request);

  if (clean(data.website, 200) !== "") {
    return json(200, {
      ok: true,
      message: "Thank you. Your enquiry has been received.",
      redirect: "/thank-you/",
    });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((ts) => now - ts < WINDOW_MS);
  if (recent.length >= LIMIT) {
    return json(429, {
      ok: false,
      message: "Too many enquiries from this connection. Please wait a few minutes or email us directly.",
    });
  }
  recent.push(now);
  hits.set(ip, recent);

  const name = clean(data.name, 120);
  const company = clean(data.company, 160);
  const email = clean(data.email, 160);
  const phone = clean(data.phone, 40);
  const country = clean(data.country, 80);
  const interest = clean(data.interest, 40);
  const product = clean(data.product, 200);
  const message = clean(data.message, 4000);
  const consent = clean(data.consent, 10);

  if (!name || !email || !message || consent !== "yes") {
    return json(422, {
      ok: false,
      message: "Please complete your name, email, message and consent before sending.",
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(422, { ok: false, message: "Please enter a valid email address." });
  }

  if (!ALLOWED[interest]) {
    return json(422, { ok: false, message: "Please select the type of enquiry." });
  }

  const subject = `Website enquiry: ${ALLOWED[interest]}${company ? ` — ${company}` : ""}`;
  const lines = [
    "New enquiry from the Westplains Agro website",
    "---------------------------------------------",
    `Name:     ${name}`,
    `Company:  ${company || "—"}`,
    `Email:    ${email}`,
    `Phone:    ${phone || "—"}`,
    `Country:  ${country || "—"}`,
    `Interest: ${ALLOWED[interest]}`,
    `Product:  ${product || "—"}`,
    "",
    "Message:",
    message,
    "",
    "---------------------------------------------",
    `Submitted: ${new Date().toISOString()}`,
    `IP:        ${ip}`,
    `Page:      ${clean(request.headers.get("referer"), 300) || "direct"}`,
  ];
  const text = lines.join("\n");

  const resendKey = process.env.RESEND_API_KEY;
  const webhook = process.env.CONTACT_WEBHOOK_URL;
  const to = process.env.CONTACT_TO || "biourja.ops@biourja.com";
  const from = process.env.CONTACT_FROM || "Westplains Agro <onboarding@resend.dev>";

  try {
    if (resendKey) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${resendKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          reply_to: email,
          subject,
          text,
        }),
      });
      if (!response.ok) {
        console.error("Resend error", response.status, await response.text());
        return json(502, {
          ok: false,
          message: "We could not deliver your enquiry right now. Please email biourja.ops@biourja.com directly.",
        });
      }
    } else if (webhook) {
      const response = await fetch(webhook, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name, company, email, phone, country,
          interest: ALLOWED[interest], product, message,
          submittedAt: new Date().toISOString(),
          source: "westplainsagro.in",
        }),
      });
      if (!response.ok) {
        console.error("Webhook error", response.status, await response.text());
        return json(502, {
          ok: false,
          message: "We could not deliver your enquiry right now. Please email biourja.ops@biourja.com directly.",
        });
      }
    } else {
      console.error("Contact form is not configured: set RESEND_API_KEY or CONTACT_WEBHOOK_URL.", { name, email, interest });
      return json(503, {
        ok: false,
        fallbackEmail: "biourja.ops@biourja.com",
        message: "Online delivery is being configured. Please send this enquiry by email and we will respond promptly.",
      });
    }
  } catch (error) {
    console.error("Contact form error", error);
    return json(502, {
      ok: false,
      message: "We could not deliver your enquiry right now. Please email biourja.ops@biourja.com directly.",
    });
  }

  return json(200, {
    ok: true,
    message: "Thank you. Your enquiry has been received and our team will respond within two working days.",
    redirect: "/thank-you/",
  });
}

export const config = { runtime: "edge" };
