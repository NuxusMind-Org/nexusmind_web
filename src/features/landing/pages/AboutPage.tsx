import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LandingNavbar } from '../components/LandingNavbar';
import { Footer } from '../components/Footer';
import { GradientBackground, AppIcon, SEO, SmartImage } from '@/components';
import { ScrollReveal } from '../components/ScrollReveal';
import { PATHS } from '@/routes/paths';
import aboutHeroImg640 from '@/assets/nexusmind_about_us_img_new_640w.webp';
import aboutHeroImg960 from '@/assets/nexusmind_about_us_img_new_960w.webp';
import aboutHeroImg1600 from '@/assets/nexusmind_about_us_img_new_1600w.webp';

interface TitleDescItem {
  title: string;
  desc: string;
}

interface AchievementItem extends TitleDescItem {
  date: string;
}

const INFRASTRUCTURE_ICONS = [
  'lucide:globe',
  'lucide:languages',
  'lucide:credit-card',
  'lucide:shield-check',
] as const;

const INSTAGRAM_URL = 'https://www.instagram.com/nexusmind.az/';
const LINKEDIN_URL = 'https://www.linkedin.com/company/135324814/';

const DEFAULT_WHO_WE_ARE_ITEMS: TitleDescItem[] = [
  {
    title: 'Sərhədsiz və rahat giriş',
    desc: 'Dünyanın hər yerindən, istənilən cihaz vasitəsilə və istənilən vəziyyətdə rahat qoşulma imkanı.',
  },
  {
    title: '3 dildə ekosistem',
    desc: 'Azərbaycan, ingilis və rus dillərində resurslar, elmi-praktik mənbələr və çox valyutalı ödəniş sistemi.',
  },
  {
    title: 'Sürətli və təhlükəsiz ödəniş',
    desc: '“E-point” ödəniş sistemi ilə tam inteqrasiya olunmuş şəffaf və rahat əməliyyat infrastrukturu.',
  },
  {
    title: 'Tam hüquqi və etik zəmanət',
    desc: 'Bütün hüquqi prinsiplərə, məlumatların məxfiliyi standartlarına və peşəkar etik kodekslərə ciddi riayət edən rəsmi korporativ fəaliyyət.',
  },
];

const DEFAULT_SERVICE_ITEMS: TitleDescItem[] = [
  {
    title: 'Fərdi konsultasiya və psixoterapiya',
    desc: 'Şəxsi çətinliklər, emosional gərginlik, özünüdərk və daxili balansın bərpası üzrə təkbətək peşəkar dəstək.',
  },
  {
    title: 'Uşaq və yeniyetmə terapiyası',
    desc: 'İnkişaf mərhələlərinə uyğun emosional, davranış və adaptasiya dəstəyi.',
  },
  {
    title: 'Psixoloji qiymətləndirmə və psixoloji diaqnostika',
    desc: 'Elmi əsaslı metodikalarla fərdi psixoloji vəziyyətin və ehtiyacların peşəkar təhlili.',
  },
  {
    title: 'Ailə və cütlük terapiyası',
    desc: 'Münasibətlərdə ünsiyyətin gücləndirilməsi, böhranların həlli və sağlam ailə dinamikasının qurulması.',
  },
  {
    title: 'Cinsi terapiya',
    desc: 'Məxfilik və peşəkar etika çərçivəsində intim və münasibət yönümlü çətinliklərin həlli.',
  },
  {
    title: 'Karyera konsultasiyası',
    desc: 'Peşə seçimi, karyera planlaması, tükənmişlik sindromu və peşəkar inkişaf istiqamətlərinin müəyyənləşdirilməsi.',
  },
  {
    title: 'Korporativ konsultasiya',
    desc: 'Şirkətlər və komandalar üçün iş mühitində psixoloji rifahın artırılması və məhsuldarlığın dəstəklənməsi.',
  },
  {
    title: 'Qrup terapiyaları',
    desc: 'Oxşar təcrübə və məqsədləri bölüşən iştirakçılar üçün mütəxəssis nəzarətində strukturlaşdırılmış qrup seansları.',
  },
  {
    title: 'Təlim',
    desc: 'Psixoloji savadlılıq, emosional zəka və şəxsi inkişaf mövzularında praktiki onlayn proqramlar.',
  },
  {
    title: 'Superviziya',
    desc: 'Psixoloqlar və sahə mütəxəssisləri üçün peşəkar təcrübə mübadiləsi, “case” təhlili dəstəyi.',
  },
];

const DEFAULT_PARTNERSHIP_ITEMS: TitleDescItem[] = [
  {
    title: 'Təcrübə və texnologiya birləşir',
    desc: 'BPM-in psixologiya sahəsində təcrübəsi “NexusMind”ın müasir rəqəmsal infrastrukturu ilə vəhdət təşkil edir.',
  },
  {
    title: 'Geniş xidmət spektri onlayn mühitə daşınır',
    desc: 'Fərdi, ailə, uşaq və korporativ konsultasiyalardan tutmuş təlim və superviziyaya qədər geniş spektrli peşəkar dəstək məkan məhdudiyyəti olmadan təqdim edilir.',
  },
  {
    title: 'Yüksək peşəkar nəzarət təmin edilir',
    desc: 'Hər seans və proqram beynəlxalq etik standartlara, sübuta əsaslanan yanaşmalara uyğun şəkildə həyata keçirilir.',
  },
];

const DEFAULT_VISION_ITEMS: TitleDescItem[] = [
  {
    title: 'Beynəlxalq standartlara uyğun və sübuta əsaslanan xidmətlər',
    desc: 'Qlobal rəqəmsal standartlarla fərdi və təşkilati ehtiyaclara cavab verən dayanıqlı onlayn psixologiya ekosistemi qurmaq.',
  },
  {
    title: 'Cəmiyyətdə maarifləndirmə',
    desc: 'Psixoloji sağlamlıq, emosional savadlılıq və psixososial rifah üzrə elmi və praktik maarifləndirmədə aktiv rol oynamaq.',
  },
  {
    title: 'Peşəkar ekosistem və inkişaf',
    desc: 'Mütəxəssislərin peşəkar inkişafını, superviziya və təcrübə mübadiləsini rəqəmsal mühitdə dəstəkləmək.',
  },
];

const DEFAULT_DIFFERENCE_ITEMS: TitleDescItem[] = [
  {
    title: 'İstənilən yerdən və vəziyyətdən qoşulma rahatlığı',
    desc: 'Yol və zaman itkisi olmadan, özünüzü ən rahat hiss etdiyiniz məkandan peşəkar dəstək almaq imkanı.',
  },
  {
    title: 'Güvənli, məxfi və hüquqi əsaslı mühit',
    desc: 'Bütün hüquqi prinsiplərə, məlumat təhlükəsizliyinə və etik kodekslərə tam uyğunluq.',
  },
  {
    title: '3 dildə resurs, mənbə və valyuta sistemi',
    desc: 'AZ / EN / RU dillərində vahid xidmət və ödəniş rahatlığı.',
  },
  {
    title: '“E-point” inteqrasiyası',
    desc: 'Müasir və təhlükəsiz rəqəmsal ödəniş infrastrukturu.',
  },
  {
    title: 'BPM tərəfdaşlığı və peşəkar kadr bazası',
    desc: 'İxtisaslaşmış psixoloqlar və multidisiplinar texnologiya komandasının birgə fəaliyyəti.',
  },
  {
    title: 'Müasir rəqəmsal və VR standartları',
    desc: 'Rəqəmsal konsultasiya alətləri və VR simulyasiya həlləri ilə yenilikçi yanaşma.',
  },
];

const DEFAULT_ACHIEVEMENTS: AchievementItem[] = [
  {
    date: 'Fevral 2026',
    title: 'IDEALISE 1.0',
    desc: 'ADNSU və İRİA-nın təşkilatçılığı ilə keçirilən startap inkubasiya proqramında 1-ci yer və 5 000 AZN qrant.',
  },
  {
    date: 'İyul 2026',
    title: 'Rəsmi hüquqi status və əqli mülkiyyət',
    desc: '“NexusMind” MMC kimi rəsmi qeydiyyatdan keçmiş, hüquqi bazası formalaşdırılmış və Əqli Mülkiyyət Agentliyi tərəfindən platforma üçün Müəlliflik Hüququnun Qeydiyyatı Şəhadətnaməsi əldə edilmişdir.',
  },
  {
    date: 'Avqust 2026',
    title: '11-ci İstanbul Beynəlxalq İxtiralar Sərgisi — ISIF',
    desc: 'Əqli mülkiyyət qeydiyyatı əsasında ADNSU-nu beynəlxalq sərgidə təmsil etmək hüququ.',
  },
  {
    date: 'Sentyabr 2026',
    title: 'QS Reimagine Education Awards & Conference 2026',
    desc: '“NexusMind” üçün beynəlxalq Tanınma Sertifikatı (Certificate of Recognition).',
  },
  {
    date: 'Oktyabr 2026',
    title: 'Qlobal forum və beynəlxalq ekosistemlərdə iştirak',
    desc: '“Global Future Forum” seçim mərhələsi və müsahibəsi, eləcə də beynəlxalq innovasiya təşəbbüslərində iştirak.',
  },
];

function isTitleDescArray(val: unknown): val is TitleDescItem[] {
  return (
    Array.isArray(val) &&
    val.length > 0 &&
    typeof val[0] === 'object' &&
    val[0] !== null &&
    'title' in val[0] &&
    'desc' in val[0]
  );
}

function isAchievementArray(val: unknown): val is AchievementItem[] {
  return (
    Array.isArray(val) &&
    val.length > 0 &&
    typeof val[0] === 'object' &&
    val[0] !== null &&
    'date' in val[0] &&
    'title' in val[0] &&
    'desc' in val[0]
  );
}

export const AboutPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const rawWhoWeAreItems = t('aboutPage.whoWeAre.items', { returnObjects: true });
  const whoWeAreItems = isTitleDescArray(rawWhoWeAreItems)
    ? rawWhoWeAreItems
    : DEFAULT_WHO_WE_ARE_ITEMS;

  const rawServiceItems = t('aboutPage.services.items', { returnObjects: true });
  const serviceItems = isTitleDescArray(rawServiceItems) ? rawServiceItems : DEFAULT_SERVICE_ITEMS;

  const rawPartnershipItems = t('aboutPage.partnership.items', { returnObjects: true });
  const partnershipItems = isTitleDescArray(rawPartnershipItems)
    ? rawPartnershipItems
    : DEFAULT_PARTNERSHIP_ITEMS;

  const rawVisionItems = t('aboutPage.visionItems', { returnObjects: true });
  const visionItems = isTitleDescArray(rawVisionItems) ? rawVisionItems : DEFAULT_VISION_ITEMS;

  const rawDifferenceItems = t('aboutPage.differenceItems', { returnObjects: true });
  const differenceItems = isTitleDescArray(rawDifferenceItems)
    ? rawDifferenceItems
    : DEFAULT_DIFFERENCE_ITEMS;

  const rawAchievements = t('aboutPage.achievements.items', { returnObjects: true });
  const achievements = isAchievementArray(rawAchievements) ? rawAchievements : DEFAULT_ACHIEVEMENTS;

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white relative overflow-x-hidden">
      <SEO
        metaTitle={`${t('aboutPage.badge', 'HAQQIMIZDA')} | NexusMind`}
        metaDescription={t(
          'aboutPage.intro',
          '“NexusMind” MMC zaman və məkan məhdudiyyətlərini aradan qaldıran, dünyanın istənilən nöqtəsindən və istənilən şəraitdə peşəkar psixoloji dəstəyə çıxışı təmin edən müasir onlayn psixologiya platformasıdır.'
        )}
      />

      {/* Unified Fixed Moving WebGL Gradient Background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
        <GradientBackground speed={0.8} resolution={0.5} />
      </div>

      {/* Navbar */}
      <div className="relative z-20">
        <LandingNavbar activePage="about" />
      </div>

      {/* Main Content — Editorial Layout */}
      <main className="relative z-10 flex-1 w-full pt-[110px] sm:pt-[130px] md:pt-[150px] pb-20 md:pb-32 px-4 sm:px-8 md:px-12 lg:px-[72px]">
        <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-14 sm:gap-16 md:gap-20">
          {/* ─────────────────────────────────────────────────────────
              1. Hero Team Image + Main Title & Intro
          ───────────────────────────────────────────────────────── */}
          <ScrollReveal className="flex flex-col gap-10 sm:gap-12">
            <div className="relative w-full aspect-[16/9] max-h-[580px] rounded-2xl overflow-hidden shadow-2xl bg-white/5">
              <SmartImage
                src={aboutHeroImg1600}
                srcSet={`${aboutHeroImg640} 640w, ${aboutHeroImg960} 960w, ${aboutHeroImg1600} 1600w`}
                sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 1280px) calc(100vw - 96px), 1160px"
                width={1600}
                height={900}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                critical
                alt={t('aboutPage.teamImageAlt', 'NexusMind peşəkar komandası')}
                className="w-full h-full object-cover object-[50%_55%]"
              />
            </div>

            <section className="flex flex-col items-start text-left gap-5">
              <span className="text-[13px] sm:text-[14px] font-bold tracking-[0.2em] uppercase text-[#00F2FF]">
                {t('aboutPage.badge', 'HAQQIMIZDA')}
              </span>

              <h1 className="text-[24px] sm:text-[32px] md:text-[38px] lg:text-[44px] font-bold text-white tracking-tight leading-[1.2]">
                {t(
                  'aboutPage.title',
                  'İstənilən yerdən, istənilən vəziyyətdə etibar edə biləcəyiniz peşəkar onlayn psixologiya platforması'
                )}
              </h1>

              <div className="w-16 h-[2px] bg-[#00F2FF]/70 my-1" />

              <p className="text-[16px] sm:text-[18px] md:text-[19px] text-white/90 leading-relaxed font-light max-w-[980px]">
                {t(
                  'aboutPage.intro',
                  '“NexusMind” MMC zaman və məkan məhdudiyyətlərini aradan qaldıran, dünyanın istənilən nöqtəsindən və istənilən şəraitdə peşəkar psixoloji dəstəyə çıxışı təmin edən müasir onlayn psixologiya platformasıdır. Biz insanlara öz rahat mühitlərindən ayrılmadan — evdə, işdə və ya səfərdə olarkən — etibarlı, məxfi və sistemli psixoloji xidmətlərdən yararlanmaq imkanı yaradırıq.'
                )}
              </p>
            </section>
          </ScrollReveal>

          <div className="w-full border-t border-white/20" />

          {/* ─────────────────────────────────────────────────────────
              2. Biz kimik? & Infrastructure Advantages
          ───────────────────────────────────────────────────────── */}
          <ScrollReveal>
            <section className="flex flex-col gap-8 sm:gap-10">
              <div className="flex flex-col gap-4 max-w-[980px]">
                <h2 className="text-[24px] sm:text-[30px] md:text-[34px] font-bold text-white tracking-tight">
                  {t('aboutPage.whoWeAre.title', 'Biz kimik?')}
                </h2>
                <p className="text-[16px] sm:text-[17px] md:text-[18px] text-white/85 leading-relaxed font-light">
                  {t(
                    'aboutPage.whoWeAre.desc',
                    '“NexusMind” MMC rəqəmsal psixologiya sahəsində beynəlxalq standartlara əsaslanan, rəsmi dövlət qeydiyyatından keçmiş və əqli mülkiyyət hüquqları qorunan innovativ platformadır. Biz peşəkar mütəxəssis təcrübəsini müasir texnologiyalarla (o cümlədən, VR konsultasiya imkanları ilə) birləşdirərək fərdlər və təşkilatlar üçün əlçatan rəqəmsal ekosistem qurmuşuq.'
                  )}
                </p>
              </div>

              <div className="flex flex-col gap-6">
                <h3 className="text-[14px] sm:text-[15px] font-semibold uppercase tracking-[0.14em] text-[#00F2FF]">
                  {t(
                    'aboutPage.whoWeAre.advantagesTitle',
                    'Platformamızın əsas infrastruktur üstünlükləri:'
                  )}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                  {whoWeAreItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-4 pt-5 border-t border-white/15"
                    >
                      <span className="mt-0.5 text-[#00F2FF] shrink-0">
                        <AppIcon
                          icon={INFRASTRUCTURE_ICONS[idx % INFRASTRUCTURE_ICONS.length]}
                          size={22}
                        />
                      </span>
                      <div className="flex flex-col gap-1.5">
                        <h4 className="text-[17px] sm:text-[18px] font-semibold text-white leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-[15px] sm:text-[16px] text-white/80 leading-relaxed font-light">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </ScrollReveal>

          <div className="w-full border-t border-white/20" />

          {/* ─────────────────────────────────────────────────────────
              3. Xidmətlərimiz (Tam onlayn formatda)
          ───────────────────────────────────────────────────────── */}
          <ScrollReveal>
            <section id="services" className="flex flex-col gap-8 sm:gap-10">
              <div className="flex flex-col gap-4 max-w-[980px]">
                <h2 className="text-[24px] sm:text-[30px] md:text-[34px] font-bold text-white tracking-tight">
                  {t('aboutPage.services.title', 'Xidmətlərimiz (Tam onlayn formatda)')}
                </h2>
                <p className="text-[16px] sm:text-[17px] md:text-[18px] text-white/85 leading-relaxed font-light">
                  {t(
                    'aboutPage.services.intro',
                    'Strateji tərəfdaşlığımız və peşəkar mütəxəssis bazamız sayəsində ənənəvi psixologiya mərkəzlərində təqdim olunan geniş spektrli xidmətləri tam onlayn formatda istifadəçilərimiz üçün əlçatan edirik:'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12">
                {serviceItems.map((service, idx) => (
                  <div
                    key={idx}
                    className="py-5 border-t border-white/15 flex items-start gap-4"
                  >
                    <span className="text-[13px] font-bold tracking-widest text-[#00F2FF]/85 tabular-nums pt-1 shrink-0 w-7">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-[17px] sm:text-[18px] font-semibold text-white leading-snug">
                        {service.title}
                      </h3>
                      <p className="text-[15px] sm:text-[16px] text-white/80 leading-relaxed font-light">
                        {service.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </ScrollReveal>

          <div className="w-full border-t border-white/20" />

          {/* ─────────────────────────────────────────────────────────
              4. Strateji ortaqlıq: Bakı Psixologiya Mərkəzi (BPM)
          ───────────────────────────────────────────────────────── */}
          <ScrollReveal>
            <section className="flex flex-col gap-8 sm:gap-10">
              <div className="flex flex-col gap-4 max-w-[980px]">
                <span className="text-[13px] font-bold tracking-[0.2em] uppercase text-[#00F2FF]">
                  {t('aboutPage.partnership.overline', 'STRATEJİ ORTAQLIQ')}
                </span>
                <h2 className="text-[24px] sm:text-[30px] md:text-[34px] font-bold text-white tracking-tight leading-snug">
                  {t(
                    'aboutPage.partnership.title',
                    'Strateji ortaqlıq: Bakı Psixologiya Mərkəzi (BPM) ilə əməkdaşlığımız'
                  )}
                </h2>
                <p className="text-[16px] sm:text-[17px] md:text-[18px] text-white/85 leading-relaxed font-light">
                  {t(
                    'aboutPage.partnership.intro',
                    'Bakı Psixologiya Mərkəzi ilə strateji ortaqlığımız “NexusMind”ın peşəkar keyfiyyət standartlarını və xidmət dərinliyini gücləndirən əsas dayaqdır. Bu əməkdaşlıq sayəsində:'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
                {partnershipItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-3 pt-5 border-t-2 border-[#00F2FF]/50"
                  >
                    <h3 className="text-[17px] sm:text-[18px] font-semibold text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[15px] sm:text-[16px] text-white/80 leading-relaxed font-light">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </ScrollReveal>

          <div className="w-full border-t border-white/20" />

          {/* ─────────────────────────────────────────────────────────
              5. Missiyamız və vizyonumuz + Fərqimiz nədir?
          ───────────────────────────────────────────────────────── */}
          <ScrollReveal>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              {/* Left Column: Missiyamız və vizyonumuz */}
              <div className="lg:col-span-7 flex flex-col gap-10">
                <h2 className="text-[24px] sm:text-[30px] md:text-[34px] font-bold text-white tracking-tight">
                  {t('aboutPage.missionVisionTitle', 'Missiyamız və vizyonumuz')}
                </h2>

                {/* Missiyamız */}
                <div className="flex flex-col gap-3.5">
                  <h3 className="text-[20px] sm:text-[22px] font-bold text-[#00F2FF] tracking-tight">
                    {t('aboutPage.missionTitle', 'Missiyamız')}
                  </h3>
                  <p className="text-[16px] sm:text-[17px] text-white/85 leading-relaxed font-light">
                    {t(
                      'aboutPage.missionDesc',
                      'Fərdlərə həyatın müxtəlif mərhələlərində peşəkar psixoloji bələdçilik etmək, rəqəmsal texnologiyaların gücü ilə keyfiyyətli psixoloji xidmətləri hər kəs üçün harada olmasından asılı olmayaraq əlçatan etmək. Biz hüquqi şəffaflıq, etik məsuliyyət, daxili harmoniya prinsiplərinə əsaslanaraq fərdi və korporativ rifahın yüksəldilməsi üçün çalışırıq.'
                    )}
                  </p>
                </div>

                <div className="w-full border-t border-white/15" />

                {/* Vizyonumuz */}
                <div className="flex flex-col gap-5">
                  <h3 className="text-[20px] sm:text-[22px] font-bold text-[#00F2FF] tracking-tight">
                    {t('aboutPage.visionTitle', 'Vizyonumuz')}
                  </h3>
                  <ul className="flex flex-col gap-5">
                    {visionItems.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-3.5">
                        <span className="mt-2.5 w-2 h-2 rounded-full bg-[#00F2FF] shrink-0" />
                        <div className="flex flex-col gap-1">
                          <span className="text-[16px] sm:text-[17px] font-semibold text-white leading-snug">
                            {item.title}
                          </span>
                          <span className="text-[15px] sm:text-[16px] text-white/80 leading-relaxed font-light">
                            {item.desc}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right Column: Fərqimiz nədir? */}
              <div className="lg:col-span-5 flex flex-col gap-6 lg:border-l lg:border-white/20 lg:pl-12">
                <h2 className="text-[24px] sm:text-[28px] font-bold text-white tracking-tight">
                  {t('aboutPage.differenceTitle', 'Fərqimiz nədir?')}
                </h2>

                <ul className="flex flex-col divide-y divide-white/15">
                  {differenceItems.map((item, idx) => (
                    <li
                      key={idx}
                      className="py-4 first:pt-1 last:pb-0 flex items-start gap-3.5"
                    >
                      <AppIcon
                        icon="lucide:check"
                        size={20}
                        className="text-[#00F2FF] shrink-0 mt-0.5"
                      />
                      <div className="flex flex-col gap-1">
                        <span className="text-[16px] sm:text-[17px] text-white font-semibold leading-snug">
                          {item.title}
                        </span>
                        <span className="text-[14px] sm:text-[15px] text-white/80 leading-relaxed font-light">
                          {item.desc}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </ScrollReveal>

          <div className="w-full border-t border-white/20" />

          {/* ─────────────────────────────────────────────────────────
              6. Uğurlarımız
          ───────────────────────────────────────────────────────── */}
          <ScrollReveal>
            <section className="flex flex-col gap-8 sm:gap-10">
              <h2 className="text-[24px] sm:text-[30px] md:text-[34px] font-bold text-white tracking-tight">
                {t('aboutPage.achievements.title', 'Uğurlarımız')}
              </h2>

              <ol className="flex flex-col divide-y divide-white/15 border-t border-b border-white/15">
                {achievements.map((item, idx) => (
                  <li
                    key={idx}
                    className="py-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 items-start"
                  >
                    <div className="md:col-span-3 flex items-center gap-2.5 text-[#00F2FF] font-semibold text-[14px] sm:text-[15px] tracking-wide">
                      <AppIcon icon="lucide:award" size={18} className="shrink-0" />
                      <span>{item.date}</span>
                    </div>
                    <div className="md:col-span-9 flex flex-col gap-1.5">
                      <h3 className="text-[17px] sm:text-[19px] font-semibold text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-[15px] sm:text-[16px] text-white/80 leading-relaxed font-light">
                        {item.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </ScrollReveal>

          {/* ─────────────────────────────────────────────────────────
              7. Rəsmi kanallarımız və bizimlə əlaqə + Dual CTAs
          ───────────────────────────────────────────────────────── */}
          <ScrollReveal>
            <section className="flex flex-col items-center text-center gap-8 pt-2">
              <div className="flex flex-col items-center gap-4 max-w-[780px]">
                <h2 className="text-[24px] sm:text-[30px] md:text-[34px] font-bold text-white tracking-tight">
                  {t('aboutPage.channels.title', 'Rəsmi kanallarımız və bizimlə əlaqə')}
                </h2>
                <p className="text-[16px] sm:text-[17px] text-white/85 leading-relaxed font-light">
                  {t(
                    'aboutPage.channels.desc',
                    'Dünyanın istənilən nöqtəsindən platformamıza qoşulmaq, mütəxəssislərimizlə seans planlamaq və yeniliklərimizi izləmək üçün rəsmi hesablarımızdan yararlana bilərsiniz:'
                  )}
                </p>
              </div>

              {/* Official Social Links */}
              <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-3 px-6 py-3 rounded-full border border-white/25 hover:border-[#00F2FF]/70 text-white/90 hover:text-white transition-colors"
                >
                  <AppIcon icon="lucide:instagram" size={19} className="text-[#00F2FF]" />
                  <span className="text-[15px] sm:text-[16px] font-medium">
                    <span className="text-white/65 mr-1.5">
                      {t('aboutPage.channels.instagramLabel', 'Instagram')}:
                    </span>
                    {t('aboutPage.channels.instagramHandle', '@nexusmind')}
                  </span>
                </a>

                <a
                  href={LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-3 px-6 py-3 rounded-full border border-white/25 hover:border-[#00F2FF]/70 text-white/90 hover:text-white transition-colors"
                >
                  <AppIcon icon="lucide:linkedin" size={19} className="text-[#00F2FF]" />
                  <span className="text-[15px] sm:text-[16px] font-medium">
                    <span className="text-white/65 mr-1.5">
                      {t('aboutPage.channels.linkedinLabel', 'LinkedIn')}:
                    </span>
                    {t('aboutPage.channels.linkedinHandle', 'NexusMind MMC')}
                  </span>
                </a>
              </div>

              {/* Dual CTA Buttons */}
              <div className="w-full flex flex-col sm:flex-row justify-center items-center gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => navigate(PATHS.REGISTER)}
                  className="group relative w-full sm:w-auto sm:min-w-[220px] h-[54px] sm:h-[58px] bg-[#4A148F] text-white text-center px-8 sm:px-12 rounded-[100px] text-[17px] sm:text-[19px] font-semibold flex items-center justify-center transition-transform duration-300 ease-out active:scale-[0.95] cursor-pointer shadow-[0_4px_25px_rgba(74,20,143,0.5)]"
                >
                  {/* Animated Conic Border */}
                  <div
                    className="absolute inset-0 rounded-[100px] pointer-events-none overflow-hidden"
                    style={{
                      padding: '2px',
                      WebkitMask:
                        'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                      WebkitMaskComposite: 'xor',
                      maskComposite: 'exclude',
                    }}
                  >
                    <div
                      className="absolute left-1/2 top-1/2 w-[200%] aspect-square -translate-x-1/2 -translate-y-1/2 transition-transform duration-700 ease-out group-hover:rotate-90"
                      style={{
                        background:
                          'conic-gradient(from 315deg, #6700FF 0%, rgba(255, 255, 255, 0.04) 25%, #FFFFFF 50%, rgba(255, 255, 255, 0.07) 75%, #6700FF 100%)',
                      }}
                    />
                  </div>
                  <span className="relative z-10 ponnala-nudge">
                    {t('aboutPage.ctaStart', 'İndi başla')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate(PATHS.EXPERTS)}
                  className="group w-full sm:w-auto sm:min-w-[220px] h-[54px] sm:h-[58px] px-8 sm:px-10 rounded-[100px] border border-white/30 hover:border-[#00F2FF]/80 bg-white/5 hover:bg-white/10 text-white text-[17px] sm:text-[19px] font-semibold inline-flex items-center justify-center gap-2.5 transition-all duration-300 active:scale-[0.96] cursor-pointer"
                >
                  <span>{t('aboutPage.ctaServices', 'Xidmətlərə keçid')}</span>
                  <AppIcon
                    icon="lucide:arrow-right"
                    size={19}
                    className="text-[#00F2FF] transition-transform duration-300 group-hover:translate-x-1"
                  />
                </button>
              </div>
            </section>
          </ScrollReveal>
        </div>
      </main>

      {/* Footer */}
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
};
