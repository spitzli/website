"use client";

import { useEffect, useRef, useState } from "react";
import { isEmailPurpose, legacyPurposes, parseEmailPurposes, purposeLabels, type EmailPurpose } from "../../email-consent";
import type { Locale } from "../../locale";

type Status = "loading" | "ready" | "submitting" | "done" | "invalid" | "unavailable";
type Choice = { token: string; purposes: EmailPurpose[] };

const copy = {
  de: {
    confirm: ["E-Mail-Auswahl bestätigen", "Auswahl bestätigen", "Deine Auswahl ist bestätigt."],
    withdraw: ["Einwilligung widerrufen", "Einwilligung widerrufen", "Diese Einwilligung wurde widerrufen."],
    loading: "Link wird gelesen.",
    invalid: "Der Link ist ungültig, abgelaufen oder wurde bereits verwendet.",
    unavailable: "Das hat gerade nicht geklappt. Versuch es gleich noch einmal.",
    submitting: "Wird gespeichert…",
    back: "Zurück zu Spitzli Cloud",
    noScript: "Aktiviere JavaScript, um den Link zu verwenden.",
  },
  en: {
    confirm: ["Confirm your email choices", "Confirm choices", "Your choices are confirmed."],
    withdraw: ["Withdraw email consent", "Withdraw consent", "This consent has been withdrawn."],
    loading: "Reading your link.",
    invalid: "This link is invalid, expired or has already been used.",
    unavailable: "That didn’t work. Try again in a moment.",
    submitting: "Saving…",
    back: "Back to Spitzli Cloud",
    noScript: "Enable JavaScript to use this link.",
  },
};

export function ConfirmSignup({ locale, withdraw = false }: { locale: Locale; withdraw?: boolean }) {
  const [status, setStatus] = useState<Status>("loading");
  const [purposes, setPurposes] = useState<EmailPurpose[]>([]);
  const choice = useRef<Choice | null>(null);
  const loaded = useRef(false);
  const pending = useRef(false);
  const text = copy[locale];
  const [title, button, done] = withdraw ? text.withdraw : text.confirm;

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const { hash, pathname, search } = window.location;
    if (hash) window.history.replaceState(window.history.state, "", pathname + search);
    const fragment = new URLSearchParams(hash.slice(1));
    const [token, duplicate] = fragment.getAll("token");
    const suppliedPurposes = fragment.getAll(withdraw ? "purpose" : "purposes");
    const [value] = suppliedPurposes;
    const selected = withdraw
      ? isEmailPurpose(value) ? [value] : null
      : value === undefined ? legacyPurposes : parseEmailPurposes(value.split(","));

    if (!token || duplicate !== undefined || suppliedPurposes.length > 1 || !selected || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setStatus("invalid");
      return;
    }
    choice.current = { token, purposes: selected };
    setPurposes(selected);
    setStatus("ready");
  }, [withdraw]);

  async function submit() {
    if (!choice.current || pending.current) return;
    pending.current = true;
    setStatus("submitting");
    const { token, purposes } = choice.current;

    try {
      const response = await fetch(withdraw ? "/api/waitlist/withdraw" : "/api/waitlist/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withdraw ? { token, purpose: purposes[0] } : { token, purposes }),
      });
      if (response.status === 200 && (await response.json())[withdraw ? "withdrawn" : "confirmed"] === true) {
        choice.current = null;
        setStatus("done");
      } else if (response.status === 400) {
        choice.current = null;
        setStatus("invalid");
      } else {
        setStatus("unavailable");
      }
    } catch {
      setStatus("unavailable");
    } finally {
      pending.current = false;
    }
  }

  const canSubmit = status === "ready" || status === "unavailable" || status === "submitting";
  const message = status === "done" ? done : status === "ready" ? "" : text[status];

  return <section className="form-frame" aria-labelledby="confirm-title">
    <h1 id="confirm-title" className="text-[clamp(2rem,6vw,3rem)]">{title}</h1>
    <noscript><p className="mt-4">{text.noScript}</p></noscript>
    {message && <p role="status" className="my-4 text-[var(--quiet)]">{message}</p>}
    {canSubmit && <>
      <ul className="my-4 list-disc space-y-2 pl-5 text-[var(--quiet)]">
        {purposes.map(purpose => <li key={purpose}>{purposeLabels[locale][purpose]}</li>)}
      </ul>
      <button className="button button-teal" type="button" disabled={status === "submitting"} onClick={submit}>
        {status === "submitting" ? text.submitting : button}
      </button>
    </>}
    {(status === "invalid" || status === "done") && <a className="underlink" href="/#waitlist">{text.back}</a>}
  </section>;
}
