import type { Lang } from './i18n';

/** Dates: Gregorian calendar and Western digits in Arabic too, so they match the times and amounts beside them. */
export const dateLocale = (lang: Lang) =>
  lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB';

/** Numbers and money: Western digits in Arabic as well. */
export const numberLocale = (lang: Lang) =>
  lang === 'ar' ? 'ar-u-nu-latn' : 'en';
