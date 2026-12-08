import { getRequestLocale } from "./request-locale";
import { LanguageSwitcher } from "./language-switcher";
import type { Locale } from "./locale";
import { ProjectPreview } from "./project-preview";
import { WaitlistForm } from "./waitlist-form";

const workflow = { en: [
  { title: "Bring your code", text: "Connect a GitHub repository and build from a specific commit. Follow the build back to the source that produced it." },
  { title: "Ship an image", text: "Deploy the built image and see where a rollout stands from the same project." },
  { title: "Give it an address", text: "Verify a domain you own and connect it to your app when managed routing is available for your workspace." },
], de: [
  { title: "Code verbinden", text: "Verbinde ein GitHub-Repository und baue einen bestimmten Commit. Du siehst, aus welchem Quellstand der Build entstanden ist." },
  { title: "Image ausrollen", text: "Rolle das gebaute Image aus und verfolge den Status im selben Projekt." },
  { title: "Domain verbinden", text: "Verifiziere deine Domain und verknüpfe sie mit deiner App, sobald verwaltetes Routing für deinen Workspace verfügbar ist." },
] };

function Brand({ locale }: { locale: Locale }) {
  return <a href="/" className="brand" aria-label={locale === "de" ? "Spitzli Cloud Startseite" : "Spitzli Cloud home"}>
    <img src="/brand/logo.svg" alt="" width={174} height={29} />
  </a>;
}

export const dynamic = "force-dynamic";

export default async function Home() {
  const locale = await getRequestLocale();
  const t = (en: string, de: string) => locale === "de" ? de : en;
  return <>
    <a className="skip" href="#content">{t("Skip to content", "Zum Inhalt springen")}</a>
    <div className="ink">
      <header className="wrap header flex items-center justify-between gap-5">
        <Brand locale={locale} />
        <nav className="flex items-center gap-5 sm:gap-8" aria-label={t("Main navigation", "Hauptnavigation")}>
          <a className="hidden sm:inline" href="#platform">{t("Platform", "Plattform")}</a>
          <a className="hidden sm:inline" href="#faq">FAQ</a>
          <a className="button button-outline" href="#waitlist">{t("Early access", "Früher Zugang")} <span aria-hidden="true">↗</span></a>
        </nav>
      </header>
      <main id="content">
        <section className="wrap hero grid items-center gap-12 lg:grid-cols-[1fr_1.08fr]">
          <div className="hero-copy">
            <p className="availability"><i aria-hidden="true" /> {t("Private early access", "Früher Zugang auf Einladung")}</p>
            <h1>{t("One control plane.", "Eine zentrale Steuerung.")}<br />{t("Your cloud", "Deine Cloud")}<span>.</span></h1>
            <p className="hero-lead">{t("Go from a Git commit to a running app. Keep builds, releases and domains in the same workspace.", "Vom Git-Commit zur laufenden App. Verwalte Builds, Releases und Domains in einem Workspace.")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a className="button button-teal" href="#waitlist">{t("Join the waitlist", "Auf die Warteliste")} <span aria-hidden="true">↗</span></a>
              <a className="underlink" href="#platform">{t("Explore the platform", "Plattform entdecken")}</a>
            </div>
          </div>
          <ProjectPreview locale={locale} />
        </section>

        <div className="paper">
          <section id="platform" className="wrap section">
            <div className="section-lead grid gap-5 md:grid-cols-[1.05fr_0.95fr] md:items-end">
              <h2>{t("From source", "Vom Quellcode")}<br className="hidden sm:inline" />{t(" to a live app.", " zur laufenden App.")}</h2>
              <p>{t("Spitzli Cloud brings the steps of a release together so your team can see what changed, what’s running and where it’s reachable.", "Spitzli Cloud bündelt die Schritte eines Releases. Dein Team sieht, was sich geändert hat, was läuft und wo die App erreichbar ist.")}</p>
            </div>
            <ol className="workflow grid md:grid-cols-3">
              {workflow[locale].map(({ title, text }, index) => <li key={title}>
                <span className="step" aria-hidden="true">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>)}
            </ol>
          </section>

          <section className="waitlist-outer wrap" id="waitlist">
            <div className="waitlist grid gap-8 lg:grid-cols-[1fr_0.85fr] lg:items-center">
              <div>
                <p className="availability"><i aria-hidden="true" /> {t("Invitation only", "Nur auf Einladung")}</p>
                <h2>{t("Get early access.", "Frühen Zugang anfragen.")}</h2>
                <p className="mt-4 max-w-md text-[var(--quiet)]">{t("Tell us where to reach you. We review requests and invite teams as capacity opens up.", "Sag uns, wie wir dich erreichen können. Wir prüfen Anfragen und laden Teams ein, sobald Plätze frei sind.")}</p>
              </div>
              {process.env.WEBSITE_ORIGIN && process.env.WAITLIST_ENDPOINT ? <WaitlistForm locale={locale} /> : <div className="form-frame">
                <p className="mb-4 text-[var(--quiet)]">{t("Request access in the Spitzli Cloud Console.", "Beantrage Zugang in der Spitzli Cloud Console.")}</p>
                <a className="button button-teal justify-between" href="https://console.spitzli.cloud/waitlist">
                  {t("Open the waitlist", "Warteliste öffnen")} <span aria-hidden="true">↗</span>
                </a>
              </div>}
            </div>
          </section>

          <section className="wrap section faq grid gap-8 md:grid-cols-[0.7fr_1fr]" id="faq">
            <div>
              <h2>{t("Questions?", "Noch Fragen?")}</h2>
              <p className="mt-4">{t("Have a project in mind? ", "Hast du ein Projekt im Kopf? ")}<a className="underlink" href="mailto:info@spitzli.dev">{t("Talk to us", "Schreib uns")}</a>.</p>
            </div>
            <div className="faq-items">
              <details><summary>{t("Who is early access for?", "Für wen ist der frühe Zugang gedacht?")}</summary><p>{t("Developers and small teams who want to try building and deploying their apps from a single workspace.", "Für Entwickler und kleine Teams, die ihre Apps in einem gemeinsamen Workspace bauen und bereitstellen möchten.")}</p></details>
              <details><summary>{t("What happens after I join?", "Was passiert nach meiner Anmeldung?")}</summary><p>{t("We save your access request and review it manually. An invitation will arrive by email if we can offer you a place.", "Wir speichern deine Zugangsanfrage und prüfen sie manuell. Sobald wir dir einen Platz anbieten können, erhältst du eine Einladung per E-Mail.")}</p></details>
              <details><summary>{t("I already have an invitation. Where do I sign in?", "Ich habe schon eine Einladung. Wo melde ich mich an?")}</summary><p>{t("Open the ", "Öffne die ")}<a className="underlink" href="https://console.spitzli.cloud">Spitzli Cloud Console</a>{t(" to sign in.", ", um dich anzumelden.")}</p></details>
            </div>
          </section>
        </div>
      </main>
      <footer className="wrap footer flex flex-wrap items-center justify-between gap-6">
        <Brand locale={locale} />
        <nav className="flex flex-wrap gap-x-6 gap-y-3" aria-label={t("Footer navigation", "Fußnavigation")}>
          <a href="https://console.spitzli.cloud">Console</a>
          <a href="/terms">{t("Terms", "AGB")}</a>
          <a href="/privacy">{t("Privacy", "Datenschutz")}</a>
          <a href="/imprint">{t("Legal notice", "Impressum")}</a>
        </nav>
        <LanguageSwitcher path="/" locale={locale} />
      </footer>
    </div>
  </>;
}
