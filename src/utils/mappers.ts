import type { DoctorDto, DoctorPriceResponse, SessionType } from '@/api/types';
import type { Psychologist } from '@/features/landing/types/psychologist.types';
import defaultAvatar from '@/assets/avatar1.webp';
import {
  getLocalizedList,
  getLocalizedTitle,
  normalizeLang,
  type SupportedLang,
} from './multilingual';
import { resolveMediaUrlWithFallback } from './mediaUrl';
import { buildExpertSlug } from './slug';

const FALLBACK_LABELS: Record<
  SupportedLang,
  {
    unknownDoctor: string;
    defaultTitle: string;
    defaultBio: string;
    experienceSuffix: string;
  }
> = {
  az: {
    unknownDoctor: 'Bilinməyən Həkim',
    defaultTitle: 'Klinik Psixoloq',
    defaultBio: 'Haqqında məlumat daxil edilməyib.',
    experienceSuffix: 'illik təcrübə',
  },
  en: {
    unknownDoctor: 'Unknown Specialist',
    defaultTitle: 'Clinical Psychologist',
    defaultBio: 'No biography provided yet.',
    experienceSuffix: 'years experience',
  },
  ru: {
    unknownDoctor: 'Неизвестный специалист',
    defaultTitle: 'Клинический психолог',
    defaultBio: 'Информация о специалисте пока не добавлена.',
    experienceSuffix: 'лет опыта',
  },
};

const normalizePriceSessionType = (value?: string): SessionType | null => {
  const upper = value?.trim().toUpperCase();
  if (upper === 'COUPLE') return 'COUPLE';
  if (upper === 'INDIVIDUAL' || upper === 'SINGLE') return 'INDIVIDUAL';
  return null;
};

const findAgeMatchingPrice = (
  prices: DoctorPriceResponse[],
  userAge?: number
): DoctorPriceResponse | null => {
  if (prices.length === 0) return null;
  if (userAge !== undefined) {
    const match = prices.find((p) => {
      const min = p.minAge ?? 0;
      const max = p.maxAge ?? 100;
      return userAge >= min && userAge <= max;
    });
    if (match) return match;
  }
  return prices[0];
};

export const resolveDoctorPrice = (
  prices?: DoctorPriceResponse[],
  userAge?: number,
  sessionType?: SessionType
): DoctorPriceResponse | null => {
  if (!prices || prices.length === 0) return null;

  if (sessionType) {
    const typedPrices = prices.filter(
      (p) => normalizePriceSessionType(p.sessionType) === sessionType
    );
    if (typedPrices.length > 0) {
      return findAgeMatchingPrice(typedPrices, userAge);
    }
  }

  return findAgeMatchingPrice(prices, userAge);
};

export const mapDoctorToPsychologist = (
  doc: DoctorDto,
  lang: SupportedLang | string = 'az',
  priceInfo?: DoctorPriceResponse | null
): Psychologist => {
  const targetLang = normalizeLang(lang);
  const labels = FALLBACK_LABELS[targetLang];

  const combinedName = [
    getLocalizedTitle(doc.name, targetLang),
    getLocalizedTitle(doc.surname, targetLang),
  ]
    .filter(Boolean)
    .join(' ');

  const resolvedName =
    getLocalizedTitle(doc.fullName, targetLang) ||
    combinedName ||
    doc.username ||
    labels.unknownDoctor;

  const explicitTitle = getLocalizedTitle(doc.title, targetLang);
  const resolvedMajor = getLocalizedTitle(doc.major, targetLang);
  const resolvedTitle = explicitTitle || resolvedMajor || labels.defaultTitle;

  const specializations = getLocalizedList(doc.specializations, targetLang);
  const therapyMethods = getLocalizedList(doc.therapy ?? doc.therapyMethods, targetLang);
  const languages = getLocalizedList(doc.languages, targetLang);
  const educationList = getLocalizedList(doc.education, targetLang);
  const certifications = getLocalizedList(doc.certificates, targetLang);
  const trainings = getLocalizedList(doc.trainings, targetLang);

  const resolvedUniversity = getLocalizedTitle(doc.university, targetLang);
  const education =
    educationList.length > 0
      ? educationList.map((edu) => ({ uni: edu, degree: '' }))
      : resolvedUniversity
        ? [{ uni: resolvedUniversity, degree: resolvedMajor }]
        : [];

  const experienceYears = typeof doc.experienceYear === 'number' && doc.experienceYear >= 0
    ? doc.experienceYear
    : 0;

  const resolvedId = doc.id ?? 0;

  return {
    id: resolvedId,
    slug: buildExpertSlug({ id: resolvedId, name: resolvedName }),
    name: resolvedName,
    title: resolvedTitle,
    specialty: explicitTitle || resolvedMajor || specializations[0] || labels.defaultTitle,
    experience: `${experienceYears} ${labels.experienceSuffix}`,
    rating: 5.0,
    price: priceInfo?.amount ?? 50,
    currency: priceInfo?.currency || 'AZN',
    image: resolveMediaUrlWithFallback(doc.imageUrl, defaultAvatar),
    description: getLocalizedTitle(doc.bio, targetLang, labels.defaultBio),
    languages,
    tags: specializations,
    therapyMethods,
    education,
    certifications,
    trainings,
  };
};
