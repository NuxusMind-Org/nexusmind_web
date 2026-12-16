// NexusMind API - Core Types & DTO Definitions
// Generated and synchronized with OpenAPI 3.1.0 specification (https://api.nexusmind.az)

// ── Common & Pagination ──────────────────────────────────────

export interface Pageable {
  page?: number;
  size?: number;
  sort?: string[];
}

export interface SortObject {
  sorted?: boolean;
  empty?: boolean;
  unsorted?: boolean;
}

export interface PageableObject {
  paged?: boolean;
  pageNumber?: number;
  pageSize?: number;
  offset?: number;
  sort?: SortObject;
  unpaged?: boolean;
}

export interface PaginatedResponse<T> {
  totalElements?: number;
  totalPages?: number;
  pageable?: PageableObject;
  size?: number;
  content?: T[];
  number?: number;
  sort?: SortObject;
  numberOfElements?: number;
  first?: boolean;
  last?: boolean;
  empty?: boolean;
}

export interface TitleDto {
  az?: string;
  en?: string;
  ru?: string;
}

export type LocalizedStringMap = TitleDto & Record<string, string | undefined>;

export type LocalizedText = string | LocalizedStringMap;

export interface LocalizedStringList {
  az?: string[];
  en?: string[];
  ru?: string[];
  [lang: string]: string[] | undefined;
}

export type LocalizedListValue =
  | string[]
  | TitleDto[]
  | LocalizedStringList
  | LocalizedStringMap
  | string
  | null
  | undefined;

export interface LocalTime {
  hour?: number;
  minute?: number;
  second?: number;
  nano?: number;
}

// ── Auth DTOs ────────────────────────────────────────────────

export type Role = 'SUPER_ADMIN' | 'BPM' | 'DOCTOR' | 'PATIENT' | 'SEO';
export type PatientMood = 'SAD' | 'HAPPY' | 'TIRED' | 'CALM' | 'NORMAL';
export type PatientGender = 'MALE' | 'FEMALE';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface DoctorLoginRequest {
  email?: string;
  password?: string;
}

export interface AuthResponse {
  token: string;
  refreshToken?: string;
  id?: number;
  userId?: number;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface PasientRegisterDto {
  name: string;
  surname: string;
  age: number;
  email: string;
  password?: string;
  phone?: string;
  registrationImageUrl?: string;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordWithOtpRequest {
  email: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export interface VerifyOtpRequest {
  email?: string;
  otp?: string;
}

export interface AdminLoginRequest {
  username?: string;
  password?: string;
}

export interface PasientRegisterEntity {
  id?: number;
  name?: string;
  surname?: string;
  email?: string;
  age?: number;
  password?: string;
  phone?: string;
  deletedAt?: string;
  mood?: PatientMood;
  moodUpdatedDate?: string;
  profileImageUrl?: string;
  registrationImageUrl?: string;
  status?: ProfileStatus | string;
  language?: ProfileLanguage | string;
  gender?: PatientGender;
  twoFactorEnabled?: boolean;
  appointments?: AppointmentEntity[];
  verified?: boolean;
}

export interface PasientResponseDto {
  id?: number;
  username?: string;
  name?: string;
  surname?: string;
  email?: string;
  age?: number;
  phone?: string;
  role?: Role;
  verified?: boolean;
}

// ── Profile DTOs ─────────────────────────────────────────────

export type ProfileStatus = 'TELEBE' | 'ISCI' | 'DIGER';
export type ProfileLanguage = 'AZ' | 'EN' | 'RU';

export interface UpdateProfileStatusRequest {
  status: ProfileStatus;
}

export interface UpdateNameRequest {
  name: string;
  surname?: string;
}

export interface UpdateLanguageRequest {
  language: ProfileLanguage;
}

export interface UpdateEmailRequest {
  newEmail: string;
}

export interface ProfileResponse {
  id?: number;
  name?: string;
  surname?: string;
  email?: string;
  profileImageUrl?: string;
  status?: ProfileStatus | string;
  language?: ProfileLanguage | string;
  twoFactorEnabled?: boolean;
}

// ── News (Xeber) DTOs ────────────────────────────────────────

export type XeberStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface XeberSectionRequestDto {
  title?: string | TitleDto;
  text?: string | TitleDto;
}

export interface XeberSectionResponseDto {
  title?: string | TitleDto;
  text?: string | TitleDto;
  sectionOrder?: number;
  order?: number; // legacy alias
}

export interface XeberRequestDto {
  title?: string | TitleDto;
  shortDescription?: string | TitleDto;
  introText?: string | TitleDto;
  sections?: XeberSectionRequestDto[];
  quote?: string;
  quoteAuthor?: string;
  imageUrl?: string[];
  category?: string;
  readTimeMinutes?: number;
  status?: XeberStatus;
  metaTitle?: string;
  metaDescription?: string | TitleDto;
  slug?: string;
  schemaMarkup?: string;
  metaKeywords?: string[];
}

export interface XeberResponseDto {
  id?: number;
  title?: string | TitleDto;
  titleDto?: TitleDto; // legacy helper
  shortDescription?: string | TitleDto;
  introText?: string | TitleDto;
  sections?: XeberSectionResponseDto[];
  quote?: string;
  quoteAuthor?: string;
  keywords?: string;
  imageUrl?: string[] | string;
  category?: string;
  readTimeMinutes?: number;
  viewCount?: number;
  metaTitle?: string;
  metaDescription?: string | TitleDto;
  slug?: string;
  schemaMarkup?: string;
  metaKeywords?: string[];
  status?: XeberStatus;
  createdAt?: string;
  updatedAt?: string;
}

export type PageXeberResponseDto = PaginatedResponse<XeberResponseDto>;

// ── Training DTOs ────────────────────────────────────────────

export type TrainingType = 'ONLINE' | 'IN_PERSON';

export interface TrainingRequest {
  title: string;
  tags?: string[];
  type: TrainingType;
  trainingDate: string;
  trainingTime: LocalTime;
  location: string;
  priceAzn: number;
  imageUrl?: string;
  live?: boolean;
}

export interface TrainingResponse {
  id?: number;
  title?: string;
  tags?: string[];
  type?: TrainingType | string;
  typeLabel?: string;
  trainingDate?: string;
  trainingTime?: LocalTime;
  location?: string;
  priceAzn?: number;
  imageUrl?: string;
  live?: boolean;
}

export type PageTrainingResponse = PaginatedResponse<TrainingResponse>;

export interface TrainingTypeCountResponse {
  value?: string;
  label?: string;
  count?: number;
}

// ── Blog DTOs ────────────────────────────────────────────────

export interface BlogSectionRequest {
  title?: string | TitleDto;
  text?: string | TitleDto;
}

export interface BlogSectionResponse {
  title?: string | TitleDto;
  text?: string | TitleDto;
  order?: number;
}

export interface BlogRequest {
  title?: string | TitleDto;
  shortDescription?: string | TitleDto;
  introText?: string | TitleDto;
  sections?: BlogSectionRequest[];
  imageUrl?: string[];
  category?: string;
  authorName?: string;
  schemaMarkup?: string;
  metaKeywords?: string[];
  metaTitle?: string;
  metaDescription?: string | TitleDto;
  slug?: string;
}

export interface BlogResponse {
  id?: number;
  title?: string | TitleDto;
  titleDto?: TitleDto;
  shortDescription?: string | TitleDto;
  introText?: string | TitleDto;
  sections?: BlogSectionResponse[];
  imageUrl?: string[] | string;
  category?: string;
  authorName?: string;
  createdAt?: string;
  updatedAt?: string;
  schemaMarkup?: string;
  metaKeywords?: string[];
  metaTitle?: string;
  metaDescription?: string | TitleDto;
  slug?: string;
}

export type PageBlogResponse = PaginatedResponse<BlogResponse>;

// ── Gallery DTOs ─────────────────────────────────────────────

export type MediaType = 'IMAGE' | 'VIDEO';
export type GalleryCategory = 'TERAPIYALAR' | 'OTAQLAR' | 'TELIMLER';

export interface GalleryItemRequest {
  title?: string | TitleDto;
  thumbnailUrl?: string;
  mediaUrl?: string;
  mediaType?: MediaType;
  category?: GalleryCategory;
  altText?: string | TitleDto;
}

export interface GalleryItemResponse {
  id?: number;
  title?: string | TitleDto;
  thumbnailUrl?: string;
  mediaUrl?: string;
  mediaType?: MediaType | string;
  category?: GalleryCategory | string;
  altText?: string | TitleDto;
  categoryLabel?: string;
  popularityScore?: number;
  createdAt?: string;
}

export type PageGalleryItemResponse = PaginatedResponse<GalleryItemResponse>;

// ── Journal DTOs ─────────────────────────────────────────────

export type JournalMood = 'VERY_LOW' | 'LOW' | 'NEUTRAL' | 'GOOD' | 'VERY_GOOD';

export interface JournalEntryRequest {
  mood: JournalMood;
  thoughts?: string;
}

export interface JournalEntryResponse {
  id?: number;
  entryDate?: string;
  mood?: JournalMood | string;
  moodLabel?: string;
  moodScore?: number;
  thoughts?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type PageJournalEntryResponse = PaginatedResponse<JournalEntryResponse>;

// ── Onboarding DTOs ──────────────────────────────────────────

export type AddressType = 'XANIM' | 'BEY';
export type TherapyFormat = 'TEK' | 'CUTLUK' | 'AILE' | 'DOSTLAR';
export type OnboardingEnvironment =
  | 'SESSIZ'
  | 'YARADICI'
  | 'TEBIET'
  | 'KITABXANA'
  | 'MINIMALIST'
  | 'SEMIMI';
export type OnboardingConcern =
  | 'AILE_PROBLEMLERI'
  | 'SEVGI_PROBLEMLERI'
  | 'TEKLIK'
  | 'GELECEK_QAYGISI'
  | 'AGIR_DEPRESSIYA'
  | 'XRONIKI_YORGUNLUQ';

export interface OnboardingRequest {
  addressType?: AddressType | null;
  therapyFormat?: TherapyFormat | null;
  parentCount?: number;
  childCount?: number;
  femaleCount?: number;
  maleCount?: number;
  environments?: OnboardingEnvironment[];
  concerns?: OnboardingConcern[];
}

export interface OnboardingResponse {
  id?: number;
  addressType?: AddressType;
  therapyFormat?: TherapyFormat;
  parentCount?: number;
  childCount?: number;
  femaleCount?: number;
  maleCount?: number;
  environments?: OnboardingEnvironment[];
  concerns?: OnboardingConcern[];
  completed?: boolean;
}

// ── Doctor & Working Hour DTOs ───────────────────────────────

export interface DoctorRegisterDto {
  name?: string;
  surname?: string;
  fatherName?: string;
  age?: number;
  phone?: string;
  cv?: string | File | Blob;
}

export interface DoctorDto {
  id?: number;
  username?: string;
  fullName?: LocalizedText;
  name?: LocalizedText;
  surname?: LocalizedText;
  title?: LocalizedText;
  major?: LocalizedText;
  university?: LocalizedText;
  bio?: LocalizedText;
  experienceYear?: number;
  imageUrl?: string;
  languages?: LocalizedListValue;
  education?: LocalizedListValue;
  certificates?: LocalizedListValue;
  specializations?: LocalizedListValue;
  therapy?: LocalizedListValue;
  therapyMethods?: LocalizedListValue;
  trainings?: string[];
}

export interface DoctorPriceDto {
  label?: string;
  minAge?: number;
  maxAge?: number;
  sessionType?: string;
  durationMin?: number;
  durationMax?: number;
  amount?: number;
  currency?: string;
}

export interface DoctorPriceEntity {
  id?: number;
  doctor?: DoctorEntity;
  label?: string;
  minAge?: number;
  maxAge?: number;
  sessionType?: string;
  durationMin?: number;
  durationMax?: number;
  amount?: number;
  currency?: string;
}

export interface DoctorPriceRequest {
  label: string;
  minAge?: number;
  maxAge?: number;
  sessionType?: string;
  durationMin?: number;
  durationMax?: number;
  amount: number;
  currency?: string;
}

export interface DoctorResponseDto {
  id?: number;
  username?: string;
  name?: LocalizedText;
  surname?: LocalizedText;
  profileImageUrl?: string;
  title?: LocalizedText;
  bio?: LocalizedText;
  major?: LocalizedText;
  university?: LocalizedText;
  education?: LocalizedListValue;
  languages?: LocalizedListValue;
  specializations?: LocalizedListValue;
  therapy?: LocalizedListValue;
  therapyMethods?: LocalizedListValue;
  certificates?: LocalizedListValue;
  prices?: DoctorPriceDto[];
}

export interface DoctorEntity {
  id?: number;
  username?: string;
  name?: LocalizedText;
  surname?: LocalizedText;
  title?: LocalizedText;
  major?: LocalizedText;
  university?: LocalizedText;
  bio?: LocalizedText;
  imageURl?: string;
  experienceYear?: number;
  profileImageUrl?: string;
  email?: string;
  password?: string;
  role?: Role;
  languages?: LocalizedListValue;
  education?: LocalizedListValue;
  certificates?: LocalizedListValue;
  specializations?: LocalizedListValue;
  therapy?: LocalizedListValue;
  therapyMethods?: LocalizedListValue;
  trainings?: string[];
  prices?: DoctorPriceEntity[];
}

export interface WorkingHourRangeRequest {
  date?: string;
  startTime?: string;
  endTime?: string;
}

export interface WorkingDayRequest {
  date?: string;
  times?: LocalTime[];
}

export interface WorkingHoursBatchRequest {
  days?: WorkingDayRequest[];
}

export interface WorkingRangeDto {
  id?: number;
  date?: string;
  startTime?: string;
  endTime?: string;
}

export interface RawAvailableSlotDto {
  date?: string | number[];
  time?: LocalTime | string | number[];
  booked?: boolean;
}

export interface AvailableSlotDto {
  date: string;
  time: string;
  booked: boolean;
}

// ── Appointment DTOs ─────────────────────────────────────────

export type AppointmentStatus =
  | 'SCHEDULED'
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'PENDING_PAYMENT';
export type AppointmentMode = 'VR' | 'VIDEO_CALL' | 'APP';
export type SessionType = 'INDIVIDUAL' | 'COUPLE';

export interface LocalTimeObject {
  hour: number;
  minute: number;
  second?: number;
  nano?: number;
}

export type AppointmentTimeSlot = string | LocalTimeObject | number[];
export type AppointmentTimeValue = AppointmentTimeSlot | AppointmentTimeSlot[];

export interface UpdateUserStatusRequest {
  status: AppointmentStatus;
}

export interface CreateAppointmentRequest {
  doctorId: number;
  appointmentDate: string;
  /** Backend expects List<LocalTime> (e.g. ["10:00:00"] or ["15:00:00", "16:00:00"]), even though OpenAPI @Schema shows string. */
  appointmentTime: string[];
  mode: AppointmentMode;
  durationMinutes?: number;
  sessionsType?: SessionType;
}

export interface SessionNoteDto {
  id?: number;
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
}

export interface CreateSessionNoteRequest {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
}

export interface SessionNote {
  id?: number;
  appointment?: AppointmentEntity;
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  createdAt?: string;
}

export interface AppointmentDto {
  id?: number;
  patientId?: number;
  patientName?: string;
  doctorId?: number;
  doctorName?: string;
  doctorProfileImageUrl?: string;
  appointmentDate?: string;
  appointmentTime?: AppointmentTimeValue;
  durationMinutes?: number;
  sessionsType?: SessionType;
  status?: AppointmentStatus;
  mode?: AppointmentMode;
  roomUrl?: string;
  hasNote?: boolean;
}

export interface AppointmentEntity {
  id?: number;
  pasient?: PasientRegisterEntity;
  doctor?: DoctorEntity;
  appointmentDate?: string;
  appointmentTime?: AppointmentTimeValue;
  finishTime?: string;
  durationMinutes?: number;
  sessionsType?: SessionType;
  status?: AppointmentStatus;
  mode?: AppointmentMode;
  roomUrl?: string;
  createdAt?: string;
  note?: SessionNote;
}

export interface JoinTokenResponse {
  token: string;
  serverUrl: string;
  roomName: string;
}

export interface CallInviteResponse {
  inviteUrl?: string;
  invite_url?: string;
  url?: string;
  link?: string;
  joinUrl?: string;
  join_url?: string;
  inviteToken?: string;
  invite_token?: string;
  token?: string;
  expiresAt?: string;
  expires_at?: string;
  [key: string]: unknown;
}

export interface JoinCallByInviteRequest {
  name?: string;
  displayName?: string;
  guestName?: string;
  [key: string]: string | undefined;
}

export interface AppointmentStatsDto {
  todayCount?: number;
  weekCount?: number;
  monthCount?: number;
}

export interface ChatMessageResponseDto {
  id?: number;
  appointmentId?: number;
  senderRole?: Role;
  senderId?: number;
  content?: string;
  sentAt?: string;
}

// ── Site Settings DTOs ───────────────────────────────────────

export interface SiteSettingsResponseDto {
  customHeadScripts?: string;
  customBodyScripts?: string;
  robotsTxt?: string;
  llmsTxt?: string;
  updatedAt?: string;
}

// ── Doctor Price & Payment DTOs ──────────────────────────────

export interface DoctorPriceResponse {
  id?: number;
  doctorId?: number;
  label?: string;
  minAge?: number;
  maxAge?: number;
  sessionType?: string;
  durationMin?: number;
  durationMax?: number;
  amount?: number;
  currency?: string;
}

export interface StartPaymentRequest {
  appointmentId?: number;
  amount?: number;
  description?: string;
}

export interface StartPaymentResponse {
  url?: string;
  redirectUrl?: string;
  redirect_url?: string;
  paymentUrl?: string;
  payment_url?: string;
  link?: string;
  orderId?: string;
  order_id?: string;
  transaction?: string;
  trans_id?: string;
  paymentId?: string;
  [key: string]: unknown;
}

// ── Universal Search DTOs ────────────────────────────────────

export type SearchResultRawItem = Record<string, unknown>;

export interface UniversalSearchParams {
  q: string;
  lang?: 'az' | 'en' | 'ru';
  types?: string[];
  page?: number;
  size?: number;
}

export interface UniversalSearchResponse {
  query?: string;
  results?: Record<string, SearchResultRawItem[]>;
}
