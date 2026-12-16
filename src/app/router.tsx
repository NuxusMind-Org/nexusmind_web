import { lazy, Suspense, useEffect } from 'react';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
  useLocation,
  type RouteObject,
} from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PATHS } from '@/routes/paths';
import type { LanguageCode } from '@/libs/i18n';
import { DEFAULT_LOCALE, localizePath } from '@/utils/localePath';
import { LandingPage } from '@/features/landing/pages/LandingPage';
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute';
import { ScrollToTop, RouteLoadingGate, RouteSkeletonForPath } from '@/components';

// Lazy-loaded route chunks so initial Home entry doesn't download all 25+ screens & WebRTC SDKs upfront
const JournalPage = lazy(() =>
  import('@/features/landing/pages/JournalPage').then((m) => ({ default: m.JournalPage }))
);
const PsychologistPage = lazy(() =>
  import('@/features/landing/pages/PsychologistPage').then((m) => ({ default: m.PsychologistPage }))
);
const ExpertsPage = lazy(() =>
  import('@/features/experts/pages/ExpertsPage').then((m) => ({ default: m.ExpertsPage }))
);
const BlogPage = lazy(() =>
  import('@/features/landing/pages/BlogPage').then((m) => ({ default: m.BlogPage }))
);
const BlogDetailPage = lazy(() =>
  import('@/features/landing/pages/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage }))
);
const NewsPage = lazy(() =>
  import('@/features/landing/pages/NewsPage').then((m) => ({ default: m.NewsPage }))
);
const NewsDetailPage = lazy(() =>
  import('@/features/landing/pages/NewsDetailPage').then((m) => ({ default: m.NewsDetailPage }))
);
const GalleryPage = lazy(() =>
  import('@/features/landing/pages/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const TrainingsPage = lazy(() =>
  import('@/features/landing/pages/TrainingsPage').then((m) => ({ default: m.TrainingsPage }))
);
const AboutPage = lazy(() =>
  import('@/features/landing/pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const FaqPage = lazy(() =>
  import('@/features/landing/pages/FaqPage').then((m) => ({ default: m.FaqPage }))
);
const TermsPage = lazy(() =>
  import('@/features/landing/pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('@/features/landing/pages/PrivacyPolicyPage').then((m) => ({
    default: m.PrivacyPolicyPage,
  }))
);
const NotFoundPage = lazy(() =>
  import('@/features/landing/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const PaymentSuccessPage = lazy(() =>
  import('@/features/payment').then((m) => ({ default: m.PaymentSuccessPage }))
);
const PaymentErrorPage = lazy(() =>
  import('@/features/payment').then((m) => ({ default: m.PaymentErrorPage }))
);
const PaymentResultPage = lazy(() =>
  import('@/features/payment').then((m) => ({ default: m.PaymentResultPage }))
);

const RegistrationPage = lazy(() =>
  import('@/features/auth/pages/RegistrationPage').then((m) => ({ default: m.RegistrationPage }))
);
const FaceCapturePage = lazy(() =>
  import('@/features/auth/pages/FaceCapturePage').then((m) => ({ default: m.FaceCapturePage }))
);
const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);
const VerifyOtpPage = lazy(() =>
  import('@/features/auth/pages/VerifyOtpPage').then((m) => ({ default: m.VerifyOtpPage }))
);
const NewPasswordPage = lazy(() =>
  import('@/features/auth/pages/NewPasswordPage').then((m) => ({ default: m.NewPasswordPage }))
);
const RegistrationSuccessPage = lazy(() =>
  import('@/features/auth/pages/RegistrationSuccessPage').then((m) => ({
    default: m.RegistrationSuccessPage,
  }))
);
const OnboardingPage = lazy(() =>
  import('@/features/onboarding/pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);

const SessionsPage = lazy(() =>
  import('@/features/sessions/pages/SessionsPage').then((m) => ({ default: m.SessionsPage }))
);
const SessionCallPage = lazy(() =>
  import('@/features/sessions/pages/SessionCallPage').then((m) => ({ default: m.SessionCallPage }))
);
const SessionFaceVerificationPage = lazy(() =>
  import('@/features/sessions/pages/SessionFaceVerificationPage').then((m) => ({
    default: m.SessionFaceVerificationPage,
  }))
);
const CoupleInviteJoinPage = lazy(() =>
  import('@/features/sessions/pages/CoupleInviteJoinPage').then((m) => ({
    default: m.CoupleInviteJoinPage,
  }))
);
const ProfilePage = lazy(() =>
  import('@/features/profile/pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import('@/features/settings/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const MiniGamesPage = lazy(() =>
  import('@/features/games/pages/MiniGamesPage').then((m) => ({ default: m.MiniGamesPage }))
);
const BreathingGamePage = lazy(() =>
  import('@/features/games/pages/BreathingGamePage').then((m) => ({ default: m.BreathingGamePage }))
);

const RootLayout = () => {
  const { pathname } = useLocation();

  return (
    <>
      <ScrollToTop />
      <RouteLoadingGate>
        <Suspense
          fallback={
            <div data-route-loading="true" className="min-h-screen w-full">
              <RouteSkeletonForPath pathname={pathname} />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </RouteLoadingGate>
    </>
  );
};

/**
 * Synchronizes i18next and `<html lang>` with the explicit locale URL prefix (`az` | `en` | `ru`).
 */
const LocaleLayout = ({ lang }: { lang: LanguageCode }) => {
  const { i18n } = useTranslation();

  useEffect(() => {
    const active = (i18n.resolvedLanguage || i18n.language || 'az').slice(0, 2).toLowerCase();
    if (active !== lang) {
      void i18n.changeLanguage(lang);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang, i18n]);

  return <Outlet />;
};

/**
 * Client-side fallback redirect for legacy unprefixed public URLs (preserving query & hash).
 * In production, `api/ssr.ts` intercepts these first with an HTTP 301 Permanent Redirect.
 */
const LegacyPublicRedirect = () => {
  const { pathname, search, hash } = useLocation();
  const target = localizePath(`${pathname}${search}${hash}`, DEFAULT_LOCALE);
  return <Navigate to={target} replace />;
};

function createLocalizedPublicRoutes(lang: LanguageCode): RouteObject {
  return {
    path: `/${lang}`,
    element: <LocaleLayout lang={lang} />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'faq', element: <FaqPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'privacy-policy', element: <PrivacyPolicyPage /> },
      { path: 'experts', element: <ExpertsPage /> },
      { path: 'experts/:slug', element: <PsychologistPage /> },
      { path: 'psychologist/:id', element: <PsychologistPage /> },
      { path: 'blog', element: <BlogPage /> },
      { path: 'blog/:slug', element: <BlogDetailPage /> },
      { path: 'news', element: <NewsPage /> },
      { path: 'news/:slug', element: <NewsDetailPage /> },
      { path: 'gallery', element: <GalleryPage /> },
      { path: 'trainings', element: <TrainingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  };
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      // Localized Public / SEO Routes (/az, /en, /ru)
      createLocalizedPublicRoutes('az'),
      createLocalizedPublicRoutes('en'),
      createLocalizedPublicRoutes('ru'),

      // Legacy Unprefixed Public Routes (SPA fallback redirects -> /az/...)
      { path: PATHS.HOME, element: <LegacyPublicRedirect /> },
      { path: PATHS.ABOUT, element: <LegacyPublicRedirect /> },
      { path: PATHS.FAQ, element: <LegacyPublicRedirect /> },
      { path: PATHS.TERMS, element: <LegacyPublicRedirect /> },
      { path: PATHS.PRIVACY_POLICY, element: <LegacyPublicRedirect /> },
      { path: PATHS.EXPERTS, element: <LegacyPublicRedirect /> },
      { path: PATHS.BLOG, element: <LegacyPublicRedirect /> },
      { path: PATHS.NEWS, element: <LegacyPublicRedirect /> },
      { path: PATHS.GALLERY, element: <LegacyPublicRedirect /> },
      { path: PATHS.TRAININGS, element: <LegacyPublicRedirect /> },
      // Dynamic legacy routes resolve canonical slug single-hop inside page components
      { path: PATHS.EXPERT_DETAIL, element: <PsychologistPage /> },
      { path: PATHS.PSYCHOLOGIST, element: <PsychologistPage /> },
      { path: PATHS.BLOG_DETAIL, element: <BlogDetailPage /> },
      { path: PATHS.NEWS_DETAIL, element: <NewsDetailPage /> },

      // Unprefixed Interactive / Callback / Auth Routes (preserved intact)
      { path: PATHS.JOURNAL, element: <JournalPage /> },
      { path: PATHS.PAYMENT_SUCCESS, element: <PaymentSuccessPage /> },
      { path: PATHS.PAYMENT_ERROR, element: <PaymentErrorPage /> },
      { path: PATHS.PAYMENT_RESULT, element: <PaymentResultPage /> },
      { path: PATHS.SESSION_INVITE_JOIN, element: <CoupleInviteJoinPage /> },
      { path: PATHS.SESSION_INVITE_JOIN_SHORT, element: <CoupleInviteJoinPage /> },

      // Auth Routes
      { path: PATHS.REGISTER, element: <RegistrationPage /> },
      { path: PATHS.FACE_CAPTURE, element: <FaceCapturePage /> },
      { path: PATHS.LOGIN, element: <LoginPage /> },
      { path: PATHS.FORGOT_PASSWORD, element: <ForgotPasswordPage /> },
      { path: PATHS.VERIFY_OTP, element: <VerifyOtpPage /> },
      { path: PATHS.NEW_PASSWORD, element: <NewPasswordPage /> },
      { path: PATHS.REGISTRATION_SUCCESS, element: <RegistrationSuccessPage /> },
      { path: PATHS.ONBOARDING, element: <OnboardingPage /> },

      // Protected Authenticated Routes
      {
        element: <ProtectedRoute />,
        children: [
          { path: PATHS.SESSIONS, element: <SessionsPage /> },
          { path: PATHS.SESSION_VERIFY_FACE, element: <SessionFaceVerificationPage /> },
          { path: PATHS.SESSION_CALL, element: <SessionCallPage /> },
          { path: PATHS.PROFILE, element: <ProfilePage /> },
          { path: PATHS.SETTINGS, element: <SettingsPage /> },
          { path: PATHS.MINI_GAMES, element: <MiniGamesPage /> },
          { path: PATHS.BREATHING_GAME, element: <BreathingGamePage /> },
        ],
      },

      // Catch-all 404
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export const AppRouter = () => {
  return <RouterProvider router={router} />;
};
