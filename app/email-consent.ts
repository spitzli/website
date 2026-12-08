export type EmailPurpose = "waitlist" | "newsletter";
export type EmailPurposeLinks = Partial<Record<EmailPurpose, string>>;
export const legacyPurposes: EmailPurpose[] = ["waitlist"];

export function isEmailPurpose(value: unknown): value is EmailPurpose {
  return value === "waitlist" || value === "newsletter";
}

export function parseEmailPurposes(value: unknown): EmailPurpose[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length === 1 && isEmailPurpose(value[0])) return [value[0]];
  if (value.length === 2 && value[0] === "waitlist" && value[1] === "newsletter") return ["waitlist", "newsletter"];
  return null;
}

export const purposeLabels = {
  de: { waitlist: "Einmalige Benachrichtigung zum Start oder frühen Zugang", newsletter: "Produktneuigkeiten von Spitzli Cloud per E-Mail" },
  en: { waitlist: "A one-time launch or early access notification", newsletter: "Spitzli Cloud product news by email" },
} as const;
