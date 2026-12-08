"use client";

import { useRef, useState, type FormEvent } from "react";

const messages: Record<number, string> = {
  400: "Enter a valid email address and acknowledge the privacy notice.",
  429: "The waitlist is receiving a lot of requests. Try again later.",
};

export function WaitlistForm() {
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
    const unavailable = "We couldn’t save your request. Try again in a moment.";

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
      setError(messages[response.status] ?? unavailable);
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
        <p className="text-xl font-semibold">Your request is on the list.</p>
        <p className="mt-2 text-[var(--quiet)]">We’ve saved it for review.</p>
      </div>}
    </div>
    <noscript><p>Request early access in the <a className="underlink" href="https://console.spitzli.cloud/waitlist">Console</a>.</p></noscript>
    {status !== "saved" && <form method="post" action="/api/waitlist" onSubmit={submit} aria-busy={status === "saving"}>
      <fieldset disabled={status === "saving"} className="grid gap-4">
        <label className="grid gap-2">Work or personal email
          <input type="email" name="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required />
        </label>
        <label hidden aria-hidden="true">Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
        <label className="consent flex items-start gap-3">
          <input type="checkbox" name="privacy" required />
          <span>I’ve read the <a href="/privacy">privacy notice</a> for my early access request.</span>
        </label>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="button button-teal justify-between" type="submit">
          {status === "saving" ? "Saving request…" : "Join the waitlist"} <span aria-hidden="true">↗</span>
        </button>
      </fieldset>
    </form>}
  </div>;
}
