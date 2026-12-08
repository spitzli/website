import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from "@react-email/components";
import { purposeLabels, type EmailPurpose, type EmailPurposeLinks } from "./email-consent";
import type { Locale } from "./locale";

type Props = {
  confirmationUrl: string;
  locale: Locale;
  purposes: EmailPurpose[];
  withdrawalUrls: EmailPurposeLinks;
};

const copy = {
  de: {
    preview: "Bestätige deine Auswahl für E-Mails von Spitzli Cloud. Der Link gilt 24 Stunden.",
    title: "Bestätige deine E-Mail-Auswahl",
    instructions: "Öffne die Bestätigungsseite und bestätige dort die folgende Auswahl.",
    action: "Bestätigungsseite öffnen",
    expires: "Der Link ist 24 Stunden gültig.",
    withdraw: { waitlist: "Wartelisten-Einwilligung widerrufen", newsletter: "Vom Newsletter abmelden" },
    unexpected: "Falls du dich nicht eingetragen hast, kannst du diese E-Mail ignorieren.",
  },
  en: {
    preview: "Confirm your email choices for Spitzli Cloud. Your link is valid for 24 hours.",
    title: "Confirm your email choices",
    instructions: "Open the confirmation page to confirm the following choices.",
    action: "Open confirmation page",
    expires: "This link is valid for 24 hours.",
    withdraw: { waitlist: "Withdraw waitlist consent", newsletter: "Unsubscribe from product news" },
    unexpected: "If you didn’t sign up, you can ignore this email.",
  },
};

export default function WaitlistConfirmationEmail({ confirmationUrl, locale, purposes, withdrawalUrls }: Props) {
  const text = copy[locale];
  return <Html lang={locale}>
    <Head />
    <Preview>{text.preview}</Preview>
    <Body style={{ margin: 0, backgroundColor: "#f4f4f6", color: "#1a1a20", fontFamily: "Arial, Helvetica, sans-serif" }}>
      <Container style={{ maxWidth: "520px", margin: "32px auto", padding: "28px", backgroundColor: "#1a1a20", color: "#fcfcfd", borderRadius: "16px" }}>
        <Text style={{ margin: "0 0 24px", fontSize: "16px", fontWeight: 700 }}>
          Spitzli Cloud<span style={{ color: "#2dd4bf" }}>.</span>
        </Text>
        <Heading as="h1" style={{ margin: "0 0 14px", fontSize: "27px", lineHeight: "34px", color: "#fcfcfd" }}>
          {text.title}
        </Heading>
        <Text style={{ margin: "0 0 20px", color: "#e5e5ea", fontSize: "16px", lineHeight: "25px" }}>
          {text.instructions}
        </Text>
        <ul style={{ margin: "0 0 20px", paddingLeft: "20px", color: "#fcfcfd", lineHeight: "25px" }}>
          {purposes.map(purpose => <li key={purpose}>{purposeLabels[locale][purpose]}</li>)}
        </ul>
        <Button href={confirmationUrl} style={{ padding: "12px 18px", backgroundColor: "#2dd4bf", color: "#102925", borderRadius: "8px", fontSize: "15px", fontWeight: 700 }}>
          {text.action}
        </Button>
        <Text style={{ margin: "20px 0 0", color: "#b7b7c1", fontSize: "14px", lineHeight: "22px" }}>
          {text.expires} {text.unexpected}
        </Text>
        {purposes.map(purpose => {
          const href = withdrawalUrls[purpose];
          return href && <Text key={purpose} style={{ margin: "12px 0 0", fontSize: "13px" }}>
            <Link href={href} style={{ color: "#99f6e4", textDecoration: "underline" }}>{text.withdraw[purpose]}</Link>
          </Text>;
        })}
      </Container>
    </Body>
  </Html>;
}

WaitlistConfirmationEmail.PreviewProps = {
  confirmationUrl: "https://spitzli.cloud/waitlist/confirm#token=preview",
  locale: "de",
  purposes: ["waitlist", "newsletter"],
  withdrawalUrls: {
    waitlist: "https://spitzli.cloud/waitlist/withdraw#token=preview-waitlist&purpose=waitlist",
    newsletter: "https://spitzli.cloud/waitlist/withdraw#token=preview-newsletter&purpose=newsletter",
  },
} satisfies Props;
