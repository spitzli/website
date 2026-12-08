import { render, toPlainText } from "@react-email/components";
import nodemailer from "nodemailer";
import { createElement } from "react";
import type { EmailPurpose, EmailPurposeLinks } from "./email-consent.ts";

export type ConfirmationLocale = "de" | "en";

function mailSettings() {
  return {
    user: process.env.WAITLIST_SMTP_USER,
    password: process.env.WAITLIST_SMTP_PASSWORD,
    from: process.env.WAITLIST_SMTP_FROM,
  };
}

export function waitlistMailConfigured() {
  const { user, password, from } = mailSettings();
  return Boolean(user && password && from);
}

export async function sendWaitlistConfirmation(email: string, confirmationUrl: string, locale: ConfirmationLocale,
  purposes: EmailPurpose[], withdrawalUrls: EmailPurposeLinks,
) {
  const { user, password, from } = mailSettings();
  if (!user || !password || !from) throw new Error("Missing waitlist mail configuration");

  const host = process.env.WAITLIST_SMTP_HOST || "pro.eu.turbo-smtp.com";
  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.WAITLIST_SMTP_PORT ?? "587"),
    secure: false,
    requireTLS: true,
    tls: { servername: host, minVersion: "TLSv1.2" },
    auth: { user, pass: password },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    dnsTimeout: 3000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  let stage = "render";
  try {
    const { default: WaitlistConfirmationEmail } = await import("./waitlist-confirmation-email.tsx");
    const html = await render(createElement(WaitlistConfirmationEmail, { confirmationUrl, locale, purposes, withdrawalUrls }));
    stage = "submit";
    const result = await transport.sendMail({
      from,
      to: { address: email, name: "" },
      subject: locale === "de" ? "Bestätige deine E-Mail-Auswahl" : "Confirm your email choices",
      html,
      text: toPlainText(html),
    });
    if (result.accepted.length !== 1) throw new Error("SMTP relay did not accept the confirmation");
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    console.warn(JSON.stringify({
      event: "waitlist.confirmation_mail_failed",
      stage,
      code: typeof code === "string" && /^[A-Z0-9_]{1,48}$/.test(code) ? code : undefined,
    }));
    throw error;
  }
}
