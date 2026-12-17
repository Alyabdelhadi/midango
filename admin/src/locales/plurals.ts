import type { MessageKey } from "./en";

type Forms = Partial<Record<Intl.LDMLPluralRule, string>>;

/** Count-dependent forms, picked with Intl.PluralRules from the `n` variable. Arabic has six:
 *  zero, one, two, few (3–10), many (11–99), other (100+). A missing form falls back to the plain key. */
export const plurals: Record<
  "en" | "ar",
  Partial<Record<MessageKey, Forms>>
> = {
  en: {
    lastDays: { one: "Last day" },
    rangeTooLong: { one: "Choose a range of up to 1 day." },
    sentToPhones: { one: "Sent to 1 phone." },
    customersCount: { one: "1 customer" },
  },
  ar: {
    lastDays: {
      one: "آخر يوم",
      two: "آخر يومين",
      few: "آخر {n} أيام",
      many: "آخر {n} يومًا",
      other: "آخر {n} يوم",
    },
    rangeTooLong: {
      one: "اختر فترة لا تزيد عن يوم واحد.",
      two: "اختر فترة لا تزيد عن يومين.",
      few: "اختر فترة لا تزيد عن {n} أيام.",
      many: "اختر فترة لا تزيد عن {n} يومًا.",
      other: "اختر فترة لا تزيد عن {n} يوم.",
    },
    sentToPhones: {
      zero: "لم تُرسل إلى أي هاتف.",
      one: "أُرسلت إلى هاتف واحد.",
      two: "أُرسلت إلى هاتفين.",
      few: "أُرسلت إلى {n} هواتف.",
      many: "أُرسلت إلى {n} هاتفًا.",
      other: "أُرسلت إلى {n} هاتف.",
    },
  },
};
