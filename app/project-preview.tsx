"use client";

import { useState } from "react";
import type { Locale } from "./locale";

const views = { en: {
  Build: {
    title: "Build from GitHub",
    status: "Image published",
    rows: [
      ["Source", "studio / atlas-web"],
      ["Commit", "84d19a2"],
      ["Artifact", "atlas-web@sha256:5ad3…"],
    ],
  },
  Deploy: {
    title: "Production deployment",
    status: "Healthy",
    rows: [
      ["Artifact", "atlas-web@sha256:5ad3…"],
      ["Runtime", "Frankfurt, DE"],
      ["Readiness", "2 / 2 replicas"],
    ],
  },
  Domain: {
    title: "Custom domain",
    status: "Verified",
    rows: [
      ["Hostname", "atlas.example"],
      ["Target", "atlas-web"],
      ["Protocol", "HTTPS"],
    ],
  },
}, de: {
  Build: {
    title: "Build aus GitHub",
    status: "Image veröffentlicht",
    rows: [
      ["Quelle", "studio / atlas-web"],
      ["Commit", "84d19a2"],
      ["Artefakt", "atlas-web@sha256:5ad3…"],
    ],
  },
  Deploy: {
    title: "Produktionsdeployment",
    status: "Betriebsbereit",
    rows: [
      ["Artefakt", "atlas-web@sha256:5ad3…"],
      ["Standort", "Frankfurt, DE"],
      ["Bereitschaft", "2 / 2 Replikate"],
    ],
  },
  Domain: {
    title: "Eigene Domain",
    status: "Verifiziert",
    rows: [
      ["Hostname", "atlas.example"],
      ["Ziel", "atlas-web"],
      ["Protokoll", "HTTPS"],
    ],
  },
}} as const;
const stages = ["Build", "Deploy", "Domain"] as const;

export function ProjectPreview({ locale }: { locale: Locale }) {
  const [active, setActive] = useState<(typeof stages)[number]>("Deploy");
  const { title, status, rows } = views[locale][active];
  return <figure className="project">
    <div className="project-top flex items-center justify-between gap-3">
      <span className="flex items-center gap-2"><img alt="" src="/brand/favicon.svg" width={23} height={23} /> Studio <span className="project-slash">/</span> Atlas</span>
      <figcaption>{locale === "de" ? "Beispielprojekt" : "Example project"}</figcaption>
    </div>
    <div className="project-body">
      <div className="project-tabs grid grid-cols-3" role="group" aria-label={locale === "de" ? "Schritt im Release" : "Release stage"}>
        {stages.map(view =>
          <button key={view} type="button" aria-pressed={active === view} onClick={() => setActive(view)}>{view}</button>
        )}
      </div>
      <div className="project-panel" aria-live="polite">
        <div className="project-title flex flex-wrap items-center justify-between gap-2">
          <p>{title}</p><span><i aria-hidden="true" />{status}</span>
        </div>
        <dl>{rows.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      </div>
    </div>
  </figure>;
}
