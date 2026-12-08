import { ProjectPreview } from "./project-preview";
import { WaitlistForm } from "./waitlist-form";

const workflow = [
  { title: "Bring your code", text: "Connect a GitHub repository and build from a specific commit. Follow the build back to the source that produced it." },
  { title: "Ship an image", text: "Deploy the built image and see where a rollout stands from the same project." },
  { title: "Give it an address", text: "Verify a domain you own and connect it to your app when managed routing is available for your workspace." },
];

function Brand() {
  return <a href="/" className="brand" aria-label="Spitzli Cloud home">
    <img src="/brand/logo.svg" alt="" width={174} height={29} />
  </a>;
}

export const dynamic = "force-dynamic";

export default function Home() {
  return <>
    <a className="skip" href="#content">Skip to content</a>
    <div className="ink">
      <header className="wrap header flex items-center justify-between gap-5">
        <Brand />
        <nav className="flex items-center gap-5 sm:gap-8" aria-label="Main navigation">
          <a className="hidden sm:inline" href="#platform">Platform</a>
          <a className="hidden sm:inline" href="#faq">FAQ</a>
          <a className="button button-outline" href="#waitlist">Early access <span aria-hidden="true">↗</span></a>
        </nav>
      </header>
      <main id="content">
        <section className="wrap hero grid items-center gap-12 lg:grid-cols-[1fr_1.08fr]">
          <div className="hero-copy">
            <p className="availability"><i aria-hidden="true" /> Private early access</p>
            <h1>One control plane.<br />Your cloud<span>.</span></h1>
            <p className="hero-lead">Go from a Git commit to a running app. Keep builds, releases and domains in the same workspace.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <a className="button button-teal" href="#waitlist">Join the waitlist <span aria-hidden="true">↗</span></a>
              <a className="underlink" href="#platform">Explore the platform</a>
            </div>
          </div>
          <ProjectPreview />
        </section>

        <div className="paper">
          <section id="platform" className="wrap section">
            <div className="section-lead grid gap-5 md:grid-cols-[1.05fr_0.95fr] md:items-end">
              <h2>From source<br className="hidden sm:inline" /> to a live app.</h2>
              <p>Spitzli Cloud brings the steps of a release together so your team can see what changed, what’s running and where it’s reachable.</p>
            </div>
            <ol className="workflow grid md:grid-cols-3">
              {workflow.map(({ title, text }, index) => <li key={title}>
                <span className="step" aria-hidden="true">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>)}
            </ol>
          </section>

          <section className="waitlist-outer wrap" id="waitlist">
            <div className="waitlist grid gap-8 lg:grid-cols-[1fr_0.85fr] lg:items-center">
              <div>
                <p className="availability"><i aria-hidden="true" /> Invitation only</p>
                <h2>Get early access.</h2>
                <p className="mt-4 max-w-md text-[var(--quiet)]">Tell us where to reach you. We review requests and invite teams as capacity opens up.</p>
              </div>
              {process.env.WEBSITE_ORIGIN && process.env.WAITLIST_ENDPOINT ? <WaitlistForm /> : <div className="form-frame">
                <p className="mb-4 text-[var(--quiet)]">Request access in the Spitzli Cloud Console.</p>
                <a className="button button-teal justify-between" href="https://console.spitzli.cloud/waitlist">
                  Open the waitlist <span aria-hidden="true">↗</span>
                </a>
              </div>}
            </div>
          </section>

          <section className="wrap section faq grid gap-8 md:grid-cols-[0.7fr_1fr]" id="faq">
            <div>
              <h2>Questions?</h2>
              <p className="mt-4">Have a project in mind? <a className="underlink" href="mailto:info@spitzli.dev">Talk to us</a>.</p>
            </div>
            <div className="faq-items">
              <details><summary>Who is early access for?</summary><p>Developers and small teams who want to try building and deploying their apps from a single workspace.</p></details>
              <details><summary>What happens after I join?</summary><p>We save your access request and review it manually. An invitation will arrive by email if we can offer you a place.</p></details>
              <details><summary>I already have an invitation. Where do I sign in?</summary><p>Open the <a className="underlink" href="https://console.spitzli.cloud">Spitzli Cloud Console</a> to sign in.</p></details>
            </div>
          </section>
        </div>
      </main>
      <footer className="wrap footer flex flex-wrap items-center justify-between gap-6">
        <Brand />
        <nav className="flex flex-wrap gap-x-6 gap-y-3" aria-label="Footer navigation">
          <a href="https://console.spitzli.cloud">Console</a>
          <a href="/privacy">Privacy</a>
          <a href="/imprint">Legal notice</a>
        </nav>
      </footer>
    </div>
  </>;
}
