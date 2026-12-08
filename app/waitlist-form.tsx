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
    const unavailable = t("We couldn’t save your request. Try again in a moment.", "Deine Anfrage konnte nicht gespeichert werden. Versuch es gleich noch einmal.");

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.get("email"),
          privacyAccepted: values.get("privacy") === "on",
          company: values.get("company"),
        }),
      });
      if (response.status === 202 && (await response.json()).accepted === true) {
        setStatus("saved");
        return;
      }
      if (response.status === 400) {
        setError(t("Enter a valid email address and acknowledge the privacy notice.", "Gib eine gültige E-Mail-Adresse ein und bestätige den Datenschutzhinweis."));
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
        <p className="text-xl font-semibold">{t("Your request is on the list.", "Deine Anfrage steht auf der Warteliste.")}</p>
        <p className="mt-2 text-[var(--quiet)]">{t("We’ve saved it for review.", "Wir haben deine Anfrage zur Prüfung gespeichert.")}</p>
      </div>}
    </div>
    <noscript><p><a className="underlink" href="https://console.spitzli.cloud/waitlist">{t("Open the waitlist in the Console", "Warteliste in der Console öffnen")}</a>.</p></noscript>
    {status !== "saved" && <form method="post" action="/api/waitlist" onSubmit={submit} aria-busy={status === "saving"}>
      <fieldset disabled={status === "saving"} className="grid gap-4">
        <label className="grid gap-2">{t("Work or personal email", "Geschäftliche oder private E-Mail-Adresse")}
          <input type="email" name="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required />
        </label>
        <label hidden aria-hidden="true">Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
        <label className="consent flex items-start gap-3">
          <input type="checkbox" name="privacy" required />
          <span>{t("I’ve read the ", "Ich habe die ")}<a href="/privacy">{t("privacy notice", "Datenschutzhinweise")}</a>{t(" for my early access request.", " für meine Zugangsanfrage gelesen.")}</span>
        </label>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="button button-teal justify-between" type="submit">
          {status === "saving" ? t("Saving request…", "Anfrage wird gespeichert…") : t("Join the waitlist", "Auf die Warteliste")} <span aria-hidden="true">↗</span>
        </button>
      </fieldset>
    </form>}
  </div>;
}
