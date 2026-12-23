// ───────────────────────────────────────────────────────────────────────────
// VetNear canonical data model (Module 13).
// One barrel file so every consumer can `import { ... } from "@/lib/types"`.
// All types are DB-compatible (plain serializable shapes) so they can move to
// Supabase/Postgres/PostGIS later without reshaping the app.
// ───────────────────────────────────────────────────────────────────────────

// ── Geo ──────────────────────────────────────────────────────────────────────
export interface Coordinates {
  latitude: number;
  longitude: number;
}

// The ten official districts of Kyiv.
export type KyivDistrict =
  | "holosiivskyi"
  | "darnytskyi"
  | "desnianskyi"
  | "dniprovskyi"
  | "obolonskyi"
  | "pecherskyi"
  | "podilskyi"
  | "sviatoshynskyi"
  | "solomianskyi"
  | "shevchenkivskyi";

// ── Animals ──────────────────────────────────────────────────────────────────
export type AnimalType =
  | "cat"
  | "dog"
  | "bird"
  | "rodent"
  | "reptile"
  | "exotic"
  | "other";

export type Sex = "male" | "female" | "unknown";

export interface PetVaccination {
  id: string;
  date: string;
  name: string;
  nextDate?: string;
  clinicName?: string;
  batchNumber?: string;
  documentDataUrl?: string;
  createdAt: string;
}

export interface PetTreatment {
  id: string;
  kind: "deworming" | "flea_tick";
  date: string;
  name: string;
  nextDate?: string;
  weightKg?: number;
  documentDataUrl?: string;
  createdAt: string;
}

export interface PetVisit {
  id: string;
  date: string;
  clinicName?: string;
  reason: string;
  outcome?: string;
  placeId?: string;
  documentDataUrl?: string;
  createdAt: string;
}

export interface PetWeightEntry {
  id: string;
  date: string;
  weightKg: number;
  createdAt: string;
}

export interface PetDocument {
  id: string;
  date: string;
  title: string;
  fileName?: string;
  dataUrl?: string;
  createdAt: string;
}

export interface PetReminder {
  id: string;
  date: string;
  title: string;
  completed?: boolean;
  createdAt: string;
}

// ── Roles & permissions (Module 12) ───────────────────────────────────────────
export type UserRole = "guest" | "user" | "partner" | "moderator" | "admin";

export type Permission =
  | "search"
  | "create_pet"
  | "submit_place"
  | "manage_own_place"
  | "moderate"
  | "manage_all";

// ── Pet profiles (Module 1) ────────────────────────────────────────────────────
export interface PetProfile {
  id: string;
  ownerId?: string; // account that owns the card (set in account mode)
  /** Set only on cards shared WITH this account (never stored): the member's role. */
  sharedRole?: "editor" | "viewer";
  /** Client-only, never stored: the owner offers this shared card to you. */
  transferOffer?: boolean;
  /** Client-only, never stored: how many family members share your own card. */
  familyCount?: number;
  name: string;
  animalType: AnimalType;
  breed?: string;
  ageYears?: number;
  ageMonths?: number;
  sex?: Sex;
  weightKg?: number;
  photoUrl?: string;
  birthDate?: string;
  microchipNumber?: string;
  allergies?: string;
  importantNotes?: string;
  favoriteClinicId?: string;
  preferredDistrict?: KyivDistrict;
  emergencyNote?: string; // quick note for urgent visits (e.g. reacts badly to anesthesia)
  vaccinations?: PetVaccination[];
  treatments?: PetTreatment[];
  visits?: PetVisit[];
  weightHistory?: PetWeightEntry[];
  documents?: PetDocument[];
  reminders?: PetReminder[];
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

// ── Places (Modules 2, 3, 4, 13, 14) ───────────────────────────────────────────
export type PlaceCategory =
  | "veterinary_clinic"
  | "emergency_vet"
  | "pet_store"
  | "vet_pharmacy"
  | "grooming"
  | "shelter"
  | "animal_volunteer_help"
  | "pet_boarding"
  | "dog_walking"
  | "dog_training"
  | "pet_friendly_place"
  | "other_pet_service";

export type PlaceStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "rejected"
  | "suspended";

// ── Data provenance & verification (P0 — data honesty) ───────────────────────
export type DataSource =
  | "demo"
  | "manual_verified"
  | "manual_unverified"
  | "partner_submitted"
  | "google_places_external"
  | "osm_external"
  /** Overture Maps open places (1.61): unchecked, like an open-map record. */
  | "overture_external";

export type VerificationStatus =
  | "demo"
  | "unverified"
  | "source_checked"
  | "verified"
  | "needs_review"
  | "needs_geocoding"
  | "rejected";

/**
 * An external candidate imported from Google Places (or similar) that has NOT
 * yet been human-reviewed. Kept separate from Place: these are review inputs,
 * never published as-is.
 */
/**
 * A Google place to call (1.62). Google's terms let us keep a place ID and
 * nothing else, so that is all a lead holds: whoever calls looks the place up
 * live in Google Maps, and only what the place itself confirms on the phone
 * becomes one of our records. A lead is never public and never a check.
 */
export interface GooglePlaceLead {
  placeId: string;
  /** Our city id (src/lib/cities). */
  city: string;
  /** What we searched for, in our own words (src/lib/google/places.ts). */
  category: PlaceCategory;
  /** Our record at the same spot, matched in memory during the import. */
  matchedPlaceId: string | null;
  /** YYYY-MM-DD: first and latest import that found it. */
  firstSeen: string;
  lastSeen: string;
}

/** Provenance fields mixed into Place / PartnerSubmission. */
export interface Provenance {
  dataSource?: DataSource;
  verificationStatus?: VerificationStatus;
  lastVerifiedAt?: string | null;
  verifiedBy?: string | null;
  sourceLabel?: string;
  sourceUrl?: string;
  dataWarning?: string;
  // Future-ready emergency confirmation (only set after a real phone call).
  phoneConfirmedAt?: string | null;
  phoneConfirmedBy?: string | null;
  emergencyNotes?: string;
  /** Separate confirmation of 24/7 public hours; a call about intake alone is insufficient. */
  hours24ConfirmedAt?: string | null;
  hours24ConfirmedBy?: string | null;
  supportedEmergencyAnimals?: AnimalType[];
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  telegram?: string;
  tiktok?: string;
  youtube?: string;
  linkedin?: string;
}

/** A single day's working hours. day: 0 = Sunday ... 6 = Saturday. */
export interface WorkingHours {
  day: number;
  open: string; // "08:00"
  close: string; // "20:00"
  closed?: boolean;
}

export interface Service {
  id: string;
  name: string;
  category?: string;
}

export interface Place {
  id: string;
  ownerId?: string;
  slug: string;
  name: string;
  category: PlaceCategory;
  description: string;
  address: string;
  /** City id from src/lib/cities (1.60). Absent means Kyiv: every earlier record is from Kyiv. */
  city?: string;
  /** Kyiv district. Absent for places outside Kyiv. */
  district?: KyivDistrict;
  latitude: number;
  longitude: number;
  /** Omitted when a source-checked listing has no published direct phone. */
  phone?: string;
  email?: string;
  website?: string;
  socialLinks?: SocialLinks;
  workingHours: WorkingHours[];
  /** Hours as written on the open map (OpenStreetMap opening_hours). Shown as text, never parsed into "open now". */
  openingHoursText?: string;
  isOpen24_7: boolean;
  /** Source-only hours in the public API; never eligible for an open-now/24h badge. */
  reportedHours24?: boolean;
  services: string[];
  animalTypes: AnimalType[];
  tags: string[];
  // Capability flags (kept from the MVP; useful as service filters)
  hasSurgery: boolean;
  hasUltrasound: boolean;
  hasXray: boolean;
  hasPharmacy: boolean;
  emergencyAvailable: boolean;
  appointmentRequired: boolean;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  verified: boolean;
  claimed: boolean;
  status: PlaceStatus;
  rating: number; // 0..5
  createdAt: string;
  updatedAt: string;
  // Provenance / verification (see Provenance). Optional: missing => treated as demo.
  dataSource?: DataSource;
  verificationStatus?: VerificationStatus;
  lastVerifiedAt?: string | null;
  verifiedBy?: string | null;
  sourceLabel?: string;
  sourceUrl?: string;
  dataWarning?: string;
  // Future-ready emergency confirmation (only set after a real phone call).
  phoneConfirmedAt?: string | null;
  phoneConfirmedBy?: string | null;
  emergencyNotes?: string;
  supportedEmergencyAnimals?: AnimalType[];
  /** Independent evidence of round-the-clock public hours, not urgent intake. */
  hours24ConfirmedAt?: string | null;
  hours24ConfirmedBy?: string | null;
  /** Source-checked operational capabilities. Keep false/undefined unless a source states them. */
  nightDoctorOnSite?: boolean;
  emergencyIntakeMode?: "walk_in" | "call_first" | "appointment_only";
  autonomousPower?: boolean;
  oxygenBoxCount?: number;
  nightDiagnostics?: string[];
  /** Official operational rule used by Kyiv municipal clinics during alerts. */
  alertPolicy?: "municipal_severity_based";
  /** Prefer the official postal address over approximate seed coordinates in external routing. */
  routeByAddress?: boolean;
  /**
   * Desk check against open sources (official chain sites, public directories).
   * It is not a phone verification: the record stays "needs_review" until called.
   */
  openSourceCheck?: {
    checkedAt: string;
    outcome: "confirmed" | "corrected" | "not_found" | "unconfirmed";
    note: string;
    sourceUrl?: string;
  };
  /** Shelters, boarding and volunteer points (1.70): what a person needs before calling. */
  care?: CareInfo;
  // Commercial tier (v1.9). Absent => "free". See PlaceTier.
  tier?: PlaceTier;
  promotedUntil?: string | null;
}

// ── Shelters and boarding (1.70) ─────────────────────────────────────────────
/** Four different things people call «притулок»; each answers a different need. */
export type CareKind = "shelter" | "municipal" | "temporary" | "volunteer";
/** Whether new animals are taken, as the source said on the day of the check. */
export type CareIntake = "open" | "by_arrangement" | "closed" | "unknown";

export interface CareInfo {
  kind: CareKind;
  intake: CareIntake;
  /** The source's own statement in plain words; never our guess. */
  intakeNote: string;
  /** Short rules: sterilisation, vaccination, deposit, papers. */
  conditions: string[];
  /** When and how one may come. */
  visit?: string;
  /** A separate number for people who want to take an animal home. */
  adoptionPhone?: string;
  /** Where the place is when it is not in the city itself. */
  outside?: string;
  /** Set only after a named volunteer confirmed the record; see lib/care/places. */
  volunteerConfirmedAt?: string | null;
  volunteerConfirmedBy?: string | null;
}

/** A place augmented with a computed distance (meters) from the user. */
export interface PlaceWithDistance extends Place {
  distanceMeters: number | null;
}

// ── Commercial tier (v1.9) ───────────────────────────────────────────────────
// `free`      — default; every place, including seed data.
// `verified`  — partner confirmed the listing by phone; no ranking effect.
// `promoted`  — the only PAID tier. It buys a small, bounded ranking boost that
//               is ALWAYS labeled in the UI and is NEVER applied to emergency
//               results. Money must not reorder urgent care.
export type PlaceTier = "free" | "verified" | "promoted";

// ── Lead events (v1.9) ───────────────────────────────────────────────────────
export type LeadEventType =
  | "call"
  | "route"
  | "website"
  | "social"
  | "request"
  | "detail_view";

export interface LeadEventInput {
  placeId: string;
  eventType: LeadEventType;
  sourcePath?: string;
}

export interface LeadEventRecord extends LeadEventInput {
  id: string;
  sessionHash: string | null;
  createdAt: string;
}

/** Aggregated lead counts for one place, for the partner dashboard. */
export interface LeadSummary {
  placeId: string;
  totals: Record<LeadEventType, number>;
  total: number;
  /** ISO date (YYYY-MM-DD) -> total events that day, ascending. */
  daily: { date: string; count: number }[];
  rangeDays: number;
}

export type TrustBadge =
  | "free"
  | "verified"
  | "claimed"
  | "updated_recently"
  | "data_outdated"
  | "emergency"
  | "open_now"
  | "partner";

// ── Discovery / filtering (Module 2) ───────────────────────────────────────────
export type RadiusMeters = 1000 | 2000 | 3000 | 5000 | 10000;

export type SortKey =
  /** 1.70 default: road time, phone and trust in one order (lib/places/browse). */
  | "best"
  | "distance"
  | "pet_match"
  | "category"
  | "open_now"
  | "emergency"
  | "verified"
  | "recent"
  | "rating";

export interface FilterState {
  category: PlaceCategory | "all";
  animal: AnimalType | "all";
  radius: RadiusMeters;
  district: KyivDistrict | "all";
  openNow: boolean;
  emergency: boolean;
  verified: boolean;
  /** 1.67 quick toggle: only records with a callable Ukrainian number. */
  phone: boolean;
  /** 1.67 quick toggle: a confirmed 24/7 schedule or the place's own 24/7 claim (labelled as such). */
  allDay: boolean;
  /** 1.67 quick toggle: checked (by call or against a source) within the last 14 days. */
  fresh: boolean;
  sort: SortKey;
}

// ── Partner onboarding & moderation (Module 5) ─────────────────────────────────
export type SubmissionStatus = PlaceStatus;

export interface PartnerSubmission {
  requestedPlan?: "free" | "verified" | "promoted" | "network";
  id: string;
  name: string;
  category: PlaceCategory;
  description: string;
  address: string;
  district: KyivDistrict;
  latitude?: number;
  longitude?: number;
  phone: string;
  email?: string;
  website?: string;
  socialLinks?: SocialLinks;
  workingHours?: WorkingHours[];
  services: string[];
  animalTypes: AnimalType[];
  emergencyAvailable: boolean;
  appointmentRequired: boolean;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  tags: string[];
  notes?: string;
  contactPerson?: string;
  /** 1.69: planned functions the partner is interested in; for the team, never shown in a profile. */
  wishes?: string;
  representativeConfirmed?: boolean;
  /** 1.70: a reader suggested this place; nobody from it has spoken to us. */
  suggestedByVisitor?: boolean;
  consentModeration?: boolean;
  mapLink?: string; // pasted Google Maps link (geocoded later / by moderator)
  phoneConfirmedAt?: string | null;
  phoneConfirmedBy?: string | null;
  status: SubmissionStatus;
  // Provenance: partner submissions are partner_submitted and unverified until reviewed.
  dataSource?: DataSource;
  verificationStatus?: VerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ModerationEvent {
  id: string;
  submissionId: string;
  action: "approved" | "rejected" | "suspended" | "requested_changes";
  reason?: string;
  actorRole: UserRole;
  createdAt: string;
}

export interface AuditLogEvent {
  id: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}

export interface ReportIssue {
  id: string;
  placeId: string;
  reason:
    | "wrong_phone"
    | "wrong_address"
    | "wrong_hours"
    | "closed_permanently"
    | "duplicate"
    | "other";
  message?: string;
  createdAt: string;
}

// ── Products & inventory (Module 6) ────────────────────────────────────────────
export type ProductCategory =
  | "cat_food"
  | "dog_food"
  | "bird_food"
  | "litter"
  | "carriers"
  | "collars"
  | "grooming_products"
  | "vet_diet"
  | "pharmacy_otc"
  | "accessories"
  | "other_product";

export type Availability =
  | "in_stock"
  | "low_stock"
  | "out_of_stock"
  | "unknown";

export type InventoryDataSource =
  | "manual"
  | "csv"
  | "api"
  | "google_sheet"
  | "mock";

export interface Product {
  id: string;
  sku: string;
  barcode?: string;
  title: string;
  brand?: string;
  category: ProductCategory;
  animalType: AnimalType;
  description?: string;
  imageUrl?: string;
  productUrl?: string;
}

export interface InventoryItem {
  id: string;
  productId: string;
  placeId: string;
  price: number;
  currency: string; // "UAH"
  stockQty?: number;
  availability: Availability;
  updatedAt: string;
  dataSource: InventoryDataSource;
}

export interface Supplier {
  id: string;
  name: string;
  website?: string;
}

export interface SupplierFeed {
  id: string;
  supplierId: string;
  url?: string;
  format: "csv" | "xlsx" | "json" | "api" | "google_sheet";
  lastSyncedAt?: string;
}

export interface InventoryImport {
  id: string;
  placeId: string;
  source: InventoryDataSource;
  fileName?: string;
  rows: number;
  accepted: number;
  rejected: number;
  status: "pending" | "validated" | "imported" | "failed";
  createdAt: string;
}

export interface StoreBranch {
  id: string;
  placeId: string;
  name: string;
  address: string;
  district: KyivDistrict;
}

// ── Requests & bookings (Module 7) ─────────────────────────────────────────────
export type RequestStatus =
  | "new"
  | "pending"
  | "confirmed"
  | "declined"
  | "cancelled"
  | "completed";

export interface ServiceRequest {
  id: string;
  petId?: string;
  placeId: string;
  serviceType: string;
  message?: string;
  preferredDate?: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
}

export type BookingRequest = ServiceRequest;

// ── Pet QR / MQR (Module 8) ────────────────────────────────────────────────────
export interface PetQrProfile {
  petId: string;
  publicSlug: string;
  ownerContact?: string;
  emergencyNotes?: string;
  allergies?: string;
  favoriteClinicId?: string;
  lostPetMode: boolean;
  publicVisibilitySettings: {
    showContact: boolean;
    showAllergies: boolean;
    showNotes: boolean;
  };
}

// ── Monetization (Module 11) ───────────────────────────────────────────────────
export type PartnerPlan = "free" | "verified" | "pro" | "multi_location";

export type SubscriptionStatus =
  | "none"
  | "trialing"
  | "active"
  | "past_due"
  | "cancelled";

// ── Analytics (Module 10) ──────────────────────────────────────────────────────
export type AnalyticsEventName =
  | "pet_profile_created"
  | "pet_profile_selected"
  | "location_allowed"
  | "location_denied"
  | "nearby_search_started"
  | "place_preview_opened"
  | "place_profile_opened"
  | "call_clicked"
  | "route_clicked"
  | "website_clicked"
  | "social_link_clicked"
  | "add_place_started"
  | "add_place_submitted"
  | "product_search_started"
  | "product_result_clicked"
  | "service_request_created"
  | "pet_assistant_question_asked"
  | "emergency_recommendation_shown"
  | "report_issue_submitted"
  | "partner_dashboard_opened"
  | "pet_scan_started"
  | "pet_scan_completed"
  | "lost_found_created"
  | "share_clicked"
  | "lead_reported"
  | "promoted_place_shown"
  | "place_saved"
  | "lost_poster_used"
  | "place_signal_sent"
  | "contact_saved"
  | "place_shared"
  | "urgent_scenario_opened"
  | "vet_view_opened";

export interface AnalyticsEvent {
  name: AnalyticsEventName;
  props?: Record<string, unknown>;
  ts: number;
}
