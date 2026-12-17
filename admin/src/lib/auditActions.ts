import type { MessageKey } from '../locales/en';

/** Plain words for the common changes; anything else shows its path only. First match wins. */
export const ACTIONS: [string, RegExp, MessageKey][] = [
  ['PUT', /^\/admin\/accounting\/venues\/[^/]+\/plan$/, 'auditFeePlan'],
  ['PUT', /^\/admin\/accounting\/statements\//, 'auditPaidStatus'],
  ['PUT', /^\/admin\/settings\/billing$/, 'auditCommission'],
  ['PUT', /^\/admin\/settings$/, 'auditRules'],
  ['POST', /^\/admin\/team$/, 'auditTeamAdded'],
  ['PUT', /^\/admin\/team\/[^/]+$/, 'auditTeamChanged'],
  ['POST', /\/reset-password$/, 'auditPasswordReset'],
  ['POST', /^\/admin\/venues$/, 'auditVenueCreated'],
  ['POST', /^\/admin\/venues\/[^/]+\/act$/, 'auditVenueOpened'],
  ['POST', /^\/admin\/venues\/[^/]+\/suspend$/, 'auditVenueSuspended'],
  ['POST', /^\/admin\/venues\/[^/]+\/unsuspend$/, 'auditVenueUnsuspended'],
  ['POST', /^\/admin\/venues\/[^/]+\/staff$/, 'auditStaffAdded'],
  ['POST', /\/photos$/, 'auditPhotoAdded'],
  ['DELETE', /\/photos\/[^/]+$/, 'auditPhotoRemoved'],
  ['PUT', /\/photos\/order$/, 'auditPhotosReordered'],
  ['PUT', /\/logo$/, 'auditLogoChanged'],
  ['DELETE', /\/logo$/, 'auditLogoRemoved'],
  ['*', /^\/admin\/(categories|features)/, 'auditSports'],
  ['*', /^\/admin\/(app-content|broadcasts)/, 'auditAppContent'],
  ['*', /^\/admin\/site-content/, 'auditWebsite'],
  ['*', /^\/admin\/legal/, 'auditLegal'],
  ['*', /^\/admin\/leads/, 'auditLead'],
  ['*', /^\/admin\/customers/, 'auditCustomer'],
  ['*', /^\/venue\/tournaments/, 'auditVenueTournaments'],
  ['*', /^\/venue\/bookings/, 'auditVenueBookings'],
  ['*', /^\/venue\//, 'auditVenueSetup'],
];

export function describe(method: string, path: string): MessageKey | null {
  return ACTIONS.find(([m, re]) => (m === '*' || m === method) && re.test(path))?.[2] ?? null;
}
