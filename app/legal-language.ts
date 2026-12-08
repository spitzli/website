import german from "./legal-de.json";
import { getRequestLocale } from "./request-locale";

const catalogue: Record<string, string> = german;

export async function getLegalLanguage() {
  const locale = await getRequestLocale();
  const formatter = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "Europe/Berlin" });
  return {
    locale,
    t: (source: string, values?: { date: string }) => {
      const message = locale === "de" ? catalogue[source] ?? source : source;
      return values ? message.replace("{date}", values.date) : message;
    },
    date: (value: string) => formatter.format(new Date(value)),
  };
}
