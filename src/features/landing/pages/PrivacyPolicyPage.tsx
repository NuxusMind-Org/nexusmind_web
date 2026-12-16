import { useTranslation } from 'react-i18next';
import { LandingNavbar } from '../components/LandingNavbar';
import { Footer } from '../components/Footer';
import { GradientBackground, SEO } from '@/components';
import { ScrollReveal } from '../components/ScrollReveal';
import { useActiveLocale } from '@/hooks/useLocale';

export const PrivacyPolicyPage = () => {
  const { t } = useTranslation();
  const lang = useActiveLocale();

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white relative overflow-x-hidden">
      <SEO
        metaTitle={t('seo.privacyPolicy.title', 'Məxfilik siyasəti | NexusMind')}
        metaDescription={t(
          'seo.privacyPolicy.description',
          'NexusMind MMC məxfilik siyasəti: fərdi məlumatların qorunması, psixoloji konfidensiallıq, şifrələmə və istifadəçi hüquqları.'
        )}
        canonicalPath={`/${lang}/privacy-policy`}
      />

      {/* Unified Fixed Moving WebGL Gradient Background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
        <GradientBackground speed={0.8} resolution={0.5} />
      </div>

      {/* Navbar */}
      <div className="relative z-20">
        <LandingNavbar />
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full pt-[110px] sm:pt-[130px] md:pt-[150px] pb-20 md:pb-32 px-4 sm:px-8 md:px-12">
        <div className="w-full max-w-[1000px] mx-auto flex flex-col gap-10">

          {/* Header Section */}
          <ScrollReveal className="w-full flex flex-col items-center text-center">
            <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-white/90 text-[12px] sm:text-[13px] font-semibold tracking-wide uppercase backdrop-blur-md shadow-sm mb-4">
              <span>{t('privacyPolicyPage.badge', 'Hüquqi məlumat')}</span>
            </div>

            <h1 className="text-[26px] min-[420px]:text-[30px] sm:text-[38px] md:text-[44px] font-bold text-white tracking-tight leading-[1.2] drop-shadow-[0_4px_16px_rgba(0,0,0,0.5)] mb-4 text-center">
              {t('privacyPolicyPage.title', 'MƏXFİLİK SİYASƏTİ (PRIVACY POLICY)')}
            </h1>

            {/* Metadata Bar */}
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-[13px] sm:text-[14px] text-white/80">
              <span className="bg-white/5 border border-white/10 px-3 py-1 rounded-lg">
                {t('privacyPolicyPage.companyLabel', 'Şirkət:')}{' '}
                <strong className="text-white">
                  {t('privacyPolicyPage.companyValue', 'NexusMind MMC ("Biz", "Şirkət" və ya "NexusMind")')}
                </strong>
              </span>
              <span className="bg-white/5 border border-white/10 px-3 py-1 rounded-lg">
                {t('privacyPolicyPage.websiteLabel', 'Veb-sayt:')}{' '}
                <strong className="text-white">
                  {t('privacyPolicyPage.websiteValue', 'www.nexusmind.az')}
                </strong>
              </span>
            </div>
          </ScrollReveal>

          {/* Straight Text Document Content Card */}
          <ScrollReveal>
            <div className="w-full bg-[#120f26]/40 backdrop-blur-2xl border border-white/15 rounded-[28px] p-6 sm:p-10 md:p-12 shadow-[0_20px_50px_rgba(0,0,0,0.35)] relative overflow-hidden flex flex-col gap-8 text-white/90 leading-relaxed font-normal">

              {/* Subtle top specular sheen */}
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />

              {/* Section 1 */}
              <section className="flex flex-col gap-3">
                <h2 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight border-b border-white/10 pb-2">
                  {t('privacyPolicyPage.section1.title', '1. Ümumi Müddəalar')}
                </h2>
                <div className="flex flex-col gap-2.5 text-[15px] sm:text-[16px] text-white/85">
                  <p>
                    <strong className="text-white">1.1.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section1.p1',
                      'NexusMind MMC istifadəçilərinin şəxsi həyatının toxunulmazlığına və fərdi məlumatlarının təhlükəsizliyinə ciddi yanaşır. Bu Məxfilik Siyasəti www.nexusmind.az veb-saytı, mobil tətbiq və Virtual Reallıq (VR) interfeysləri vasitəsilə toplanan məlumatların necə işləndiyini və qorunduğunu müəyyən edir.'
                    )}
                  </p>
                  <p>
                    <strong className="text-white">1.2.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section1.p2',
                      'Şəxsi məlumatların və seans qeydlərinin toplanması, saxlanılması və mühafizəsi bu Məxfilik Siyasəti və "Fərdi məlumatlar haqqında" Azərbaycan Respublikasının Qanunu başda olmaqla müvafiq qanunvericilik aktları ilə tənzimlənir.'
                    )}
                  </p>
                </div>
              </section>

              {/* Section 2 */}
              <section className="flex flex-col gap-3">
                <h2 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight border-b border-white/10 pb-2">
                  {t('privacyPolicyPage.section2.title', '2. Toplanan Məlumatlar və İşlənmə Məqsədi')}
                </h2>
                <div className="flex flex-col gap-2.5 text-[15px] sm:text-[16px] text-white/85">
                  <p>
                    <strong className="text-white">2.1.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section2.p1',
                      'Platformadan istifadə zamanı qeydiyyat məlumatlarınız (ad, soyad, əlaqə vasitələri və s.), ödəniş əməliyyatlarına dair texniki məlumatlar və platformadaxili fəaliyyət göstəriciləri xidmətin düzgün təşkili məqsədilə toplanılır.'
                    )}
                  </p>
                  <p>
                    <strong className="text-white">
                      {t('privacyPolicyPage.section2.p2Label', '2.2. Məlumatların İstifadəsi Məhdudiyyəti:')}
                    </strong>{' '}
                    {t(
                      'privacyPolicyPage.section2.p2Text',
                      'İstifadəçilərə aid şəxsi, psixoloji və sağlamlıq məlumatları yalnız xidmətin təşkili (seansların bron edilməsi, mütəxəssisə yönləndirmə, texniki dəstək) məqsədilə işlənilir. Bu məlumatlar istifadəçinin açıq razılığı olmadan reklam, marketinq və ya üçüncü şəxslərin kommersiya maraqları üçün istifadə edilə bilməz və satıla bilməz.'
                    )}
                  </p>
                </div>
              </section>

              {/* Section 3 */}
              <section className="flex flex-col gap-3">
                <h2 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight border-b border-white/10 pb-2">
                  {t(
                    'privacyPolicyPage.section3.title',
                    '3. Psixoloji Konfidensiallıq və Tərəfdaşla Məlumat Mübadiləsi'
                  )}
                </h2>
                <div className="flex flex-col gap-2.5 text-[15px] sm:text-[16px] text-white/85">
                  <p>
                    <strong className="text-white">3.1.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section3.p1',
                      'Psixoloji seanslar zamanı paylaşılan məlumatların məxfiliyi (psixoloji konfidensiallıq) eksklüziv strateji tərəfdaşımız olan Bakı Psixologiya Mərkəzinin (BPM) peşəkar etik kodeksinə və Azərbaycan Respublikasının qanunvericiliyinə uyğun olaraq mütəxəssislər tərəfindən tam təmin edilir.'
                    )}
                  </p>
                  <p>
                    <strong className="text-white">3.2.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section3.p2',
                      'İstifadəçinin həyat və sağlamlığı üçün kəskin və təcili təhlükə yarada biləcək böhran halları istisna olmaqla (bu halda məlumat dərhal BPM-in məsul növbətçi heyətinə ötürülür), fərdi psixoloji məlumatlar üçüncü tərəflərə açıqlanmır.'
                    )}
                  </p>
                </div>
              </section>

              {/* Section 4 */}
              <section className="flex flex-col gap-3">
                <h2 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight border-b border-white/10 pb-2">
                  {t('privacyPolicyPage.section4.title', '4. Audio və Video Yazıların Qadağan Edilməsi')}
                </h2>
                <div className="flex flex-col gap-2.5 text-[15px] sm:text-[16px] text-white/85">
                  <p>
                    <strong className="text-white">4.1.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section4.p1',
                      'İstifadəçilərin məxfiliyini maksimum səviyyədə qorumaq məqsədilə platforma üzərindən keçirilən psixoloji konsultasiyaların audio və ya video formatında qeydə alınması (yazılması) standart qaydada həyata keçirilmir.'
                    )}
                  </p>
                  <p>
                    <strong className="text-white">4.2.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section4.p2',
                      'Seansın audio və ya video yazısının aparılması yalnız qanunvericiliklə müəyyən edilmiş ayrıca hüquqi əsas və bütün tərəflərin (istifadəçi və mütəxəssisin) əvvəlcədən verilmiş yazılı razılığı olduqda mümkündür.'
                    )}
                  </p>
                </div>
              </section>

              {/* Section 5 */}
              <section className="flex flex-col gap-3">
                <h2 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight border-b border-white/10 pb-2">
                  {t('privacyPolicyPage.section5.title', '5. Süni İntellekt (AI) və Məlumat Təhlükəsizliyi')}
                </h2>
                <div className="flex flex-col gap-2.5 text-[15px] sm:text-[16px] text-white/85">
                  <p>
                    <strong className="text-white">5.1.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section5.p1',
                      'Platformada istifadə olunan süni intellekt (AI) əsaslı dəstək alətləri məxfilik prinsiplərinə tam uyğun işləyir.'
                    )}
                  </p>
                  <p>
                    <strong className="text-white">5.2.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section5.p2',
                      'İstifadəçinin şəxsiyyətini müəyyən etməyə imkan verən heç bir fərdi, psixoloji və ya sağlamlıq məlumatı AI modellərinin təlimi (training) və ya kommersiya məqsədləri üçün istifadə edilmir.'
                    )}
                  </p>
                </div>
              </section>

              {/* Section 6 */}
              <section className="flex flex-col gap-3">
                <h2 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight border-b border-white/10 pb-2">
                  {t('privacyPolicyPage.section6.title', '6. Texniki Mühafizə və Üçüncü Tərəf Xidmətləri')}
                </h2>
                <div className="flex flex-col gap-2.5 text-[15px] sm:text-[16px] text-white/85">
                  <p>
                    <strong className="text-white">6.1.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section6.p1',
                      'NexusMind MMC məlumatların icazəsiz girişdən, dəyişdirilmədən və ya sızmadan qorunması üçün müasir şifrələmə və təhlükəsizlik protokollarından istifadə edir.'
                    )}
                  </p>
                  <p>
                    <strong className="text-white">6.2.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section6.p2',
                      'Ödənişlərin emalı və bulud infrastrukturunun fəaliyyəti yalnız beynəlxalq təhlükəsizlik standartlarına cavab verən sertifikatlaşdırılmış ödəniş şlüzləri və server provayderləri vasitəsilə həyata keçirilir.'
                    )}
                  </p>
                </div>
              </section>

              {/* Section 7 */}
              <section className="flex flex-col gap-3">
                <h2 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight border-b border-white/10 pb-2">
                  {t('privacyPolicyPage.section7.title', '7. İstifadəçi Hüquqları və Əlaqə')}
                </h2>
                <div className="flex flex-col gap-2.5 text-[15px] sm:text-[16px] text-white/85">
                  <p>
                    <strong className="text-white">7.1.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section7.p1',
                      'İstifadəçi istənilən vaxt öz şəxsi məlumatlarına baxmaq, onlara düzəliş etmək və ya hesabının silinməsi ilə birlikdə məlumatlarının sistemdən çıxarılmasını tələb etmək hüququna malikdir.'
                    )}
                  </p>
                  <p>
                    <strong className="text-white">7.2.</strong>{' '}
                    {t(
                      'privacyPolicyPage.section7.p2',
                      'Məxfilik Siyasəti və fərdi məlumatlarınızın qorunması ilə bağlı bütün sual və sorğularınız üçün bizimlə əlaqə saxlaya bilərsiniz:'
                    )}
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 mt-1">
                    <p>
                      {t('privacyPolicyPage.section7.emailLabel', 'E-poçt:')}{' '}
                      <a
                        href="mailto:info@nexusmind.az"
                        className="text-white hover:text-accent font-medium underline transition-colors"
                      >
                        info@nexusmind.az
                      </a>
                    </p>
                    <p>
                      {t('privacyPolicyPage.section7.websiteLabel', 'Veb-sayt:')}{' '}
                      <a
                        href="https://www.nexusmind.az"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-white hover:text-accent font-medium underline transition-colors"
                      >
                        www.nexusmind.az
                      </a>
                    </p>
                  </div>
                </div>
              </section>

            </div>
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
