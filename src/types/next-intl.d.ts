// Type-safe translation keys: gives `useTranslations` and `getTranslations`
// full autocomplete and compile-time errors for missing keys.
import type es from "../../messages/es.json";

type Messages = typeof es;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface IntlMessages extends Messages {}
}
