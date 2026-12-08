"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Locale } from "./locale";

export function WaitlistForm({ locale }: { locale: Locale }) {
  const t = (en: string, de: string) => locale === "de" ? de : en;
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setStatus("saving");
    setError("");
    const values = new FormData(event.currentTarget);
    const privacyAccepted = values.get("privacy") === "on";
    const newsletterAccepted = values.get("newsletter") === "on";
    if (!privacyAccepted && !newsletterAccepted) {
      pending.current = false;
      setStatus("idle");
      setError(t("Choose at least one type of email.", "Wähle mindestens eine Art von E-Mail aus."));
      return;
    }
    const unavailable = t("We couldn’t save your signup. Try again in a moment.", "Deine Anmeldung konnte nicht gespeichert werden. Versuch es gleich noch einmal.");

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.get("email"),
          privacyAccepted,
          newsletterAccepted,
          company: values.get("company"),
          locale,
        }),
      });
      if (response.status === 202) {
        setStatus("saved");
        return;
      }
      if (response.status === 400) {
        setError(t("Enter a valid email address and confirm your signup.", "Gib eine gültige E-Mail-Adresse ein und bestätige deine Anmeldung."));
      } else if (response.status === 429) {
        setError(t("The waitlist is receiving a lot of requests. Try again later.", "Die Warteliste erhält gerade viele Anfragen. Versuch es später erneut."));
      } else {
        setError(unavailable);
      }
    } catch {
      setError(unavailable);
    } finally {
      pending.current = false;
      setStatus(current => current === "saved" ? current : "idle");
    }
  }

  return <div className="form-frame">
    <div role="status" aria-live="polite">
      {status === "saved" && <div className="accepted">
        <p className="text-xl font-semibold">{t("Check your inbox.", "Schau in deinen Posteingang.")}</p>
        <p className="mt-2 text-[var(--quiet)]">{t("Open the link in your email to confirm your choices.", "Öffne den Link in der E-Mail, um deine Auswahl zu bestätigen.")}</p>
      </div>}
    </div>
    <noscript><p>{t("Enable JavaScript to join the waitlist.", "Aktiviere JavaScript, um dich auf die Warteliste einzutragen.")}</p></noscript>
    {status !== "saved" && <form method="post" action="/api/waitlist" onSubmit={submit} aria-busy={status === "saving"}>
      <fieldset disabled={status === "saving"} className="grid gap-4">
        <label className="grid gap-2">{t("Work or personal email", "Geschäftliche oder private E-Mail-Adresse")}
          <input type="email" name="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required />
        </label>
        <label hidden aria-hidden="true">Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
        <label className="consent flex items-start gap-3">
          <input type="checkbox" name="privacy" />
          <span>{t("I’d like a one-time email from Spitzli Cloud about launch or early access.", "Ich möchte von Spitzli Cloud einmalig per E-Mail über den Start oder frühen Zugang informiert werden.")}</span>
        </label>
        <label className="consent flex items-start gap-3">
          <input type="checkbox" name="newsletter" />
          <span>{t("I’d like to receive product news from Spitzli Cloud by email. I can unsubscribe at any time.", "Ich möchte per E-Mail Produktneuigkeiten von Spitzli Cloud erhalten. Ich kann mich jederzeit abmelden.")}</span>
        </label>
        <a className="underlink text-sm" href="/privacy">{t("Privacy notice", "Datenschutzerklärung")}</a>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="button button-teal justify-between" type="submit">
          {status === "saving" ? t("Saving…", "Wird gespeichert…") : t("Send confirmation email", "Bestätigungs-E-Mail anfordern")} <span aria-hidden="true">↗</span>
        </button>
      </fieldset>
    </form>}
  </div>;
}
