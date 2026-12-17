import type { MessageKey } from '../locales/en';

export type Role = 'PlatformOperator' | 'VenueManager' | 'DeskStaff';

/** A platform operator's admin role (see api Platform/OperatorAccess.cs). */
export type OperatorRole = 'Owner' | 'Finance' | 'Support' | 'Content';
export const OPERATOR_ROLES: OperatorRole[] = ['Owner', 'Finance', 'Support', 'Content'];

export type Staff = {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  venueId: string | null;
  mustChangePassword: boolean;
  /** Operators only; null for venue staff. */
  operatorRole: OperatorRole | null;
};

export type StaffSummary = { id: string; email: string; displayName: string; role: Role; active: boolean };

/** iconUrl is an uploaded icon ("/media/…"); it overrides the category's iconKey where shown. */
export type Feature = { id: string; nameEn: string; nameAr: string; iconUrl: string | null };

export type Category = {
  id: string;
  nameEn: string;
  nameAr: string;
  iconKey: string;
  durationsMinutes: number[];
  playersPerMatch: number;
  sortOrder: number;
  active: boolean;
  features: Feature[];
  iconUrl: string | null;
};

export type VenueSummary = { id: string; nameEn: string; nameAr: string; published: boolean; suspended: boolean };

/** A change an operator made while the venue was open. `at` is UTC. */
/** GET /admin/venues/{id}. */
export type VenueDetail = {
  id: string;
  nameEn: string;
  nameAr: string;
  addressEn: string | null;
  addressAr: string | null;
  published: boolean;
  suspended: boolean;
  currencyCode: string;
  timeZoneId: string;
  vatPercent: number;
  createdAt: string;
  courts: { nameEn: string; nameAr: string; sportEn: string; sportAr: string; indoor: boolean; hourlyPrice: number; active: boolean }[];
  staff: { id: string; displayName: string; email: string; role: 'VenueManager' | 'DeskStaff'; active: boolean }[];
};

export type OperatorAction = { at: string; operatorName: string; method: string; path: string; status: number };

export type Day = 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
export const DAYS: Day[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Times are "HH:mm:ss" on the wire. */
export type Hours = { day: Day; opens: string; closes: string };

/** A peak or off-peak period. Times are "HH:mm:ss"; to <= from runs past midnight. */
export type Band = { day: Day; from: string; to: string; hourlyPrice: number };

export type QuoteSegment = { from: string; to: string; hourlyPrice: number; amount: number };

export type Quote = {
  courtId: string;
  day: Day;
  start: string;
  minutes: number;
  total: number;
  net: number;
  vat: number;
  vatPercent: number;
  currency: string;
  segments: QuoteSegment[];
};

export type Court = {
  id: string;
  categoryId: string;
  nameEn: string;
  nameAr: string;
  indoor: boolean;
  hourlyPrice: number;
  featureIds: string[];
  sortOrder: number;
  active: boolean;
  bands: Band[];
};

export type CourtInput = Omit<Court, 'id' | 'bands'>;

export type MissingItem = 'address' | 'location' | 'hours' | 'courts';
export const CHECKLIST: MissingItem[] = ['address', 'location', 'hours', 'courts'];

export type Venue = {
  id: string;
  nameEn: string;
  nameAr: string;
  addressEn: string | null;
  addressAr: string | null;
  latitude: number | null;
  longitude: number | null;
  timeZoneId: string;
  currencyCode: string;
  vatPercent: number;
  freeCancellationHours: number;
  published: boolean;
  hours: Hours[];
  courts: Court[];
  missingForPublish: MissingItem[];
  logoUrl: string | null;
  photos: Photo[];
};

/** In display order; url is "/media/…". */
export type Photo = { id: string; url: string };

export const ROLE_KEY: Record<Role, MessageKey> = {
  PlatformOperator: 'rolePlatformOperator',
  VenueManager: 'roleVenueManager',
  DeskStaff: 'roleDeskStaff',
};
export const OP_ROLE_KEY: Record<OperatorRole, MessageKey> = {
  Owner: 'opRoleOwner',
  Finance: 'opRoleFinance',
  Support: 'opRoleSupport',
  Content: 'opRoleContent',
};

export const DAY_KEY: Record<Day, MessageKey> = {
  Sunday: 'daySunday',
  Monday: 'dayMonday',
  Tuesday: 'dayTuesday',
  Wednesday: 'dayWednesday',
  Thursday: 'dayThursday',
  Friday: 'dayFriday',
  Saturday: 'daySaturday',
};

export const MISSING_KEY: Record<MissingItem, MessageKey> = {
  address: 'missingAddress',
  location: 'missingLocation',
  hours: 'missingHours',
  courts: 'missingCourts',
};

export type BookingKind = 'Booking' | 'Block';
export type BookingStatus = 'Confirmed' | 'Cancelled' | 'NoShow';

/** Times carry the venue's offset, e.g. "2026-11-19T20:00:00+03:00". phoneMasked is "•••• 1234" or null (walk-in, block). */
export type StaffBooking = {
  id: string;
  reference: string;
  kind: BookingKind;
  source: 'App' | 'Staff';
  courtId: string;
  courtNameEn: string;
  courtNameAr: string;
  startsAt: string;
  endsAt: string;
  minutes: number;
  total: number;
  currency: string;
  status: BookingStatus;
  customerId: string | null;
  customerName: string | null;
  phoneMasked: string | null;
  note: string | null;
  lateCancellation: boolean;
  cancelledByVenue: boolean;
  createdAt: string;
  checkedInAt: string | null;
  cashCollected: number | null;
  noShowAt: string | null;
  /** Open match: the organiser is the booking's customer; `players` are the active joiners in join order. */
  match: StaffMatch | null;
  /** The organiser's points discount (owed to the venue by Midango) and the cash left to take at the desk. */
  pointsDiscount: number;
  amountToPay: number;
};

export type StaffMatchPlayer = {
  customerId: string;
  name: string | null;
  maskedPhone: string;
  joinedAt: string;
  checkedInAt: string | null;
  cashCollected: number | null;
  noShowAt: string | null;
  /** This player's points discount on their share, and the cash left to take. */
  pointsDiscount: number;
  amountToPay: number;
};

export type StaffMatch = {
  maxPlayers: number;
  level: string | null;
  share: number;
  organiserShare: number;
  players: StaffMatchPlayer[];
};

export type ScheduleCourt = { id: string; categoryId: string; nameEn: string; nameAr: string; durationsMinutes: number[] };

/** One business day: from/to are the opening period (or the calendar day when closed). */
export type Schedule = {
  date: string;
  open: boolean;
  from: string;
  to: string;
  currency: string;
  courts: ScheduleCourt[];
  bookings: StaffBooking[];
};

export type VenueCustomer = {
  id: string;
  name: string | null;
  phoneMasked: string;
  bookings: number;
  cancellations: number;
  noShows: number;
  lastBookingAt: string;
};

export type CustomerLookup = { id: string; name: string | null; phoneMasked: string };

export type Today = {
  date: string;
  open: boolean;
  from: string;
  to: string;
  bookings: number;
  bookedMinutes: number;
  occupancyPercent: number;
  cashExpected: number;
  currency: string;
  cancelled: number;
  cashCollected: number;
  noShows: number;
  next: StaffBooking[];
  /** Points discounts at today's check-ins: owed to the venue by Midango, not in cashCollected. */
  paidWithPoints: number;
};

export type HeatCell = { day: Day; hour: number; percent: number; bookedMinutes: number; openMinutes: number };
export type CashRow = {
  weekStart: string;
  courtId: string;
  courtNameEn: string;
  courtNameAr: string;
  cash: number;
  checkIns: number;
  /** Points discounts at check-in: owed by Midango, not in cash. */
  pointsDiscount: number;
};
export type PlatformSettings = {
  reminderHoursBefore: number;
  noShowLimit: number;
  noShowWindowDays: number;
  limitedUpcomingBookings: number;
  pointsPerSar: number;
  silverGames: number;
  goldGames: number;
  silverMultiplier: number;
  goldMultiplier: number;
  tierWindowDays: number;
  pointsPerRedeemStep: number;
  sarPerRedeemStep: number;
  maxRedeemPercent: number;
};

export type Report = {
  from: string;
  to: string;
  currency: string;
  dayStartHour: number;
  bookings: number;
  occupancyPercent: number;
  cashCollected: number;
  checkIns: number;
  played: number;
  noShows: number;
  noShowRatePercent: number;
  lateCancellations: number;
  venueCancellations: number;
  heatmap: HeatCell[];
  cash: CashRow[];
  pointsDiscount: number;
};

export type VenueLead = {
  id: string;
  venueName: string;
  contactName: string;
  phone: string;
  city: string;
  courts: number;
  message: string | null;
  language: string;
  createdAt: string;
  contactedAt: string | null;
};

export type TournamentFormat = 'Knockout' | 'RoundRobin';
export type TournamentStatus = 'Draft' | 'Published' | 'InProgress' | 'Finished' | 'Cancelled';
export type TeamStatus = 'Registered' | 'Waitlisted' | 'Withdrawn';
export type PlayLevel = 'Beginner' | 'Intermediate' | 'Advanced';

/** Times carry the venue's offset, like bookings. */
export type TournamentSummary = {
  id: string;
  nameEn: string;
  nameAr: string;
  categoryId: string;
  format: TournamentFormat;
  status: TournamentStatus;
  startsAt: string;
  endsAt: string;
  registrationClosesAt: string;
  maxTeams: number;
  registered: number;
  waitlisted: number;
  entryFee: number;
  currency: string;
};

export type TournamentTeam = {
  id: string;
  name: string;
  status: TeamStatus;
  registeredAt: string;
  captain: { name: string; maskedPhone: string };
  members: string[];
  checkedInAt: string | null;
  cashCollected: number | null;
  /** Set by the draw; groupNo only in round robin. */
  drawPosition: number | null;
  groupNo: number | null;
};

/** The create/update body; the detail carries the same fields. */
export type TournamentInput = {
  categoryId: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  format: TournamentFormat;
  teamSize: number;
  maxTeams: number;
  entryFee: number;
  level: PlayLevel | null;
  courtIds: string[];
  startsAt: string;
  endsAt: string;
  registrationClosesAt: string;
};

export type Tournament = TournamentInput & {
  id: string;
  currency: string;
  status: TournamentStatus;
  courts: { id: string; nameEn: string; nameAr: string }[];
  teams: TournamentTeam[];
  matchMinutes: number | null;
  groupCount: number | null;
  drawnAt: string | null;
  championTeamId: string | null;
  /** The drawn schedule runs past the tournament's end. */
  overrunsEnd: boolean;
  matches: TournamentMatch[];
  groups: TournamentGroup[];
};

/** A side of a match: null until the feeding match is decided. */
export type MatchTeam = { id: string; name: string };

export type TournamentMatch = {
  id: string;
  stage: 'Knockout' | 'Group';
  round: number;
  position: number;
  groupNo: number | null;
  teamA: MatchTeam | null;
  teamB: MatchTeam | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerTeamId: string | null;
  isBye: boolean;
  courtId: string | null;
  courtNameEn: string | null;
  courtNameAr: string | null;
  startsAt: string | null;
  nextMatchId: string | null;
  nextSlot: 'A' | 'B' | null;
};

export type GroupStanding = {
  teamId: string;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scoreFor: number;
  scoreAgainst: number;
  points: number;
};

/** Standings arrive already ordered. */
export type TournamentGroup = { groupNo: number; standings: GroupStanding[] };

/** A publish 409 lists the bookings in the way. */
export type TournamentClash = { courtNameEn: string; courtNameAr: string; startsAt: string; endsAt: string; reference: string };

export const FORMAT_KEY: Record<TournamentFormat, MessageKey> = { Knockout: 'formatKnockout', RoundRobin: 'formatRoundRobin' };
export const TOURNAMENT_STATUS_KEY: Record<TournamentStatus, MessageKey> = {
  Draft: 'tournamentDraft',
  Published: 'tournamentPublished',
  InProgress: 'tournamentInProgress',
  Finished: 'tournamentFinished',
  Cancelled: 'tournamentCancelled',
};
export const LEVEL_KEY: Record<PlayLevel, MessageKey> = {
  Beginner: 'levelBeginner',
  Intermediate: 'levelIntermediate',
  Advanced: 'levelAdvanced',
};

/** Operator view of an app customer (GET /admin/customers). createdAt is UTC; phone is full. */
export type AdminCustomerRow = {
  id: string;
  name: string | null;
  phone: string;
  createdAt: string;
  bookings: number;
  noShowsInWindow: number;
  limited: boolean;
  blocked: boolean;
};

export type AdminCustomerList = { items: AdminCustomerRow[]; total: number };

export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold';

/** Times carry the booking's venue offset. The DTO has no currency. */
export type AdminCustomerBooking = {
  id: string;
  reference: string;
  venueNameEn: string;
  venueNameAr: string;
  courtNameEn: string;
  courtNameAr: string;
  startsAt: string;
  minutes: number;
  total: number;
  currency: string;
  status: BookingStatus;
  role: 'organiser' | 'player';
  checkedInAt: string | null;
  noShowAt: string | null;
  lateCancellation: boolean;
  cancelledByVenue: boolean;
};

export type AdminCustomerTournament = {
  tournamentId: string;
  nameEn: string;
  nameAr: string;
  teamName: string;
  status: TeamStatus;
  startsAt: string;
};

/** blockedAt and noShowsClearedAt are UTC. */
export type AdminCustomer = {
  id: string;
  name: string | null;
  phone: string;
  createdAt: string;
  blockedAt: string | null;
  blockedReason: string | null;
  blockedBy: string | null;
  noShowsClearedAt: string | null;
  stats: {
    bookings: number;
    checkedIn: number;
    cancelled: number;
    lateCancellations: number;
    noShows: number;
    noShowsInWindow: number;
    matchesJoined: number;
    tournamentTeams: number;
  };
  limited: boolean;
  points: { balance: number; tier: LoyaltyTier };
  devices: number;
  bookings: AdminCustomerBooking[];
  tournaments: AdminCustomerTournament[];
};

export const TIER_KEY: Record<LoyaltyTier, MessageKey> = { Bronze: 'tierBronze', Silver: 'tierSilver', Gold: 'tierGold' };
export const TEAM_STATUS_KEY: Record<TeamStatus, MessageKey> = {
  Registered: 'teamRegistered',
  Waitlisted: 'teamWaitlisted',
  Withdrawn: 'teamWithdrawn',
};

export type BannerLinkType = 'None' | 'Venue' | 'Tournament' | 'Url';

export type Banner = {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string | null;
  bodyAr: string | null;
  imageUrl: string | null;
  linkType: BannerLinkType;
  linkTarget: string | null;
  active: boolean;
  sortOrder: number;
};

export type AppContent = {
  minAndroidBuild: number;
  minIosBuild: number;
  androidStoreUrl: string | null;
  iosStoreUrl: string | null;
  maintenance: boolean;
  maintenanceMessageEn: string | null;
  maintenanceMessageAr: string | null;
  updatedAt: string;
  banners: Banner[];
  featured: { id: string; nameEn: string; nameAr: string; logoUrl: string | null; published: boolean }[];
  venues: { id: string; nameEn: string; nameAr: string }[];
  tournaments: { id: string; nameEn: string; nameAr: string; startsAt: string }[];
};

export type Broadcast = {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  sentAt: string;
  sentBy: string | null;
  devices: number;
  delivered: number;
};

export type SiteText = { key: string; en: string; ar: string };

export type SiteFaq = {
  id: string;
  questionEn: string;
  questionAr: string;
  answerEn: string;
  answerAr: string;
  sortOrder: number;
};

export type SiteContact = { email: string | null; phone: string | null; whatsApp: string | null; instagram: string | null };

export type SiteContent = {
  texts: SiteText[];
  faqs: SiteFaq[];
  contact: SiteContact;
  androidStoreUrl: string | null;
  iosStoreUrl: string | null;
};

export type OverviewDay = {
  date: string;
  bookings: number;
  newCustomers: number;
  checkIns: number;
  noShows: number;
  /** In the overview's main currency only. */
  cash: number;
};


/** GET /admin/overview: "made" = created in the period, "played" = started in it (up to now). */
export type Overview = {
  days: number;
  from: string;
  to: string;
  mainCurrency: string;
  venuesLive: number;
  venuesDraft: number;
  venuesSuspended: number;
  courtsActive: number;
  customers: number;
  customersBlocked: number;
  newCustomers: number;
  bookingsMade: number;
  appBookings: number;
  staffBookings: number;
  openMatches: number;
  cancelled: number;
  played: number;
  checkIns: number;
  noShows: number;
  noShowRatePercent: number;
  cash: { currency: string; amount: number }[];
  upcomingBookings: number;
  leadsWaiting: number;
  attention: {
    leadsWaiting: number;
    unpaidMonth: string;
    unpaidStatements: number;
    errorsLast24h: number;
    liveWithoutPhotos: number;
    liveWithoutManager: number;
  };
  previous: { bookingsMade: number; newCustomers: number; cash: number; noShowRatePercent: number };
  series: OverviewDay[];
  topVenues: { id: string; nameEn: string; nameAr: string; bookings: number; checkIns: number; noShows: number }[];
  bySport: { id: string; nameEn: string; nameAr: string; bookings: number }[];
  recent: {
    id: string;
    reference: string;
    customerName: string | null;
    venueNameEn: string;
    venueNameAr: string;
    startsAt: string;
    createdAt: string;
    status: BookingStatus;
    source: 'App' | 'Staff';
    checkedIn: boolean;
    total: number;
    currency: string;
  }[];
};

export type FeeMode = 'Default' | 'Percent' | 'Fixed';

export type StatementRow = {
  venueId: string;
  nameEn: string;
  nameAr: string;
  currency: string;
  published: boolean;
  suspended: boolean;
  feeMode: FeeMode;
  /** The percent in force (the default one for Default); null on a fixed fee. */
  percent: number | null;
  feeMonthly: number | null;
  bookings: number;
  cash: number;
  fee: number;
  pointsOwed: number;
  /** fee − pointsOwed: positive = the venue owes Midango. */
  net: number;
  paidAt: string | null;
  paidAmount: number | null;
};

export type Statement = {
  month: string;
  defaultPercent: number;
  rows: StatementRow[];
  totals: { currency: string; cash: number; fee: number; pointsOwed: number; net: number; paid: number; outstanding: number }[];
};

export type TeamMember = {
  id: string;
  email: string;
  displayName: string;
  role: OperatorRole;
  active: boolean;
  mustChangePassword: boolean;
  createdAt: string;
};

export type AuditEntry = {
  id: number;
  at: string;
  operatorName: string;
  method: string;
  path: string;
  status: number;
  venueId: string | null;
  venueNameEn: string | null;
  venueNameAr: string | null;
};

export type ErrorEntry = {
  id: number;
  at: string;
  method: string;
  path: string;
  exceptionType: string;
  message: string;
  detail: string;
  staffName: string | null;
  traceId: string;
};

export type Paged<T> = { items: T[]; total: number };
