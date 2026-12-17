import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ar } from '../locales/ar';
import { en, type MessageKey } from '../locales/en';
import { plurals } from '../locales/plurals';
import { numberLocale } from './locale';

export type Lang = 'en' | 'ar';

const dictionaries: Record<Lang, Record<MessageKey, string>> = { en, ar };

type I18n = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  /** The name in the interface language, from any { nameEn, nameAr } record. */
  name: (item: { nameEn: string; nameAr: string }) => string;
  /** Currency amount, e.g. "$240.00"; isolated as one unit inside Arabic text. */
  money: (amount: number, currency: string) => string;
  /** A count with separators: "1,250". */
  num: (n: number) => string;
  /** A percentage given as 0–100: "12.5%". */
  pct: (value: number) => string;
  /** Items as one list in the interface language: "A, B, C" / "أ، ب، ج". */
  list: (items: string[]) => string;
};

const I18nContext = createContext<I18n | null>(null);

function storedLang(): Lang {
  try {
    return localStorage.getItem('mg-lang') === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(storedLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem('mg-lang', next);
    } catch {
      // Storage blocked (private mode): the choice lasts for this visit only.
    }
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      // A count in `n` picks the right plural form (Arabic has six).
      const n = vars?.n;
      let text = (typeof n === 'number' && plurals[lang][key]?.[new Intl.PluralRules(lang).select(n)]) || dictionaries[lang][key];
      for (const [k, v] of Object.entries(vars ?? {})) text = text.replaceAll(`{${k}}`, String(v));
      return text;
    },
    [lang],
  );

  const name = useCallback(
    (item: { nameEn: string; nameAr: string }) => (lang === 'ar' ? item.nameAr : item.nameEn),
    [lang],
  );

  const money = useCallback(
    (amount: number, currency: string) =>
      // Western digits in Arabic too, so amounts match the times and minutes printed next to them.
      // Arabic text would reorder "US$ 12.00" around the digits, so the amount is kept as one
      // left-to-right unit (U+2066…U+2069), written the way it is on receipts: "$12.00", "SAR 240.00".
      lang === 'ar'
        ? `\u2066${new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount)}\u2069`
        : new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount),
    [lang],
  );

  const num = useCallback((n: number) => new Intl.NumberFormat(numberLocale(lang)).format(n), [lang]);
  const pct = useCallback(
    (value: number) => new Intl.NumberFormat(numberLocale(lang), { style: 'percent', maximumFractionDigits: 1 }).format(value / 100),
    [lang],
  );

  const list = useCallback(
    (items: string[]) => new Intl.ListFormat(lang, { style: 'short', type: 'unit' }).format(items),
    [lang],
  );

  return <I18nContext.Provider value={{ lang, setLang, t, name, money, num, pct, list }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
