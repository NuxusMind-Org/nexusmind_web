import { useState, useRef, useEffect, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components';
import type { ProfileLanguage, ProfileStatus } from '@/api/types';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { useChangePassword } from '@/features/auth/hooks/useChangePassword';
import { LandingNavbar } from '@/features/landing/components/LandingNavbar';
import { Footer } from '@/features/landing/components/Footer';
import { resolveMediaUrl } from '@/utils/mediaUrl';
import {
  extractApiErrorMessage,
  useDeleteProfilePhoto,
  useUpdateProfileEmail,
  useUpdateProfileLanguage,
  useUpdateProfileName,
  useUpdateProfileStatus,
  useUploadProfilePhoto,
} from '../hooks/useProfileMutations';

const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_PHOTO_TYPES = new Set(['image/png', 'image/jpeg']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z]).*$/;

const normalizeProfileStatus = (raw?: string): ProfileStatus => {
  const normalized = raw?.trim().toUpperCase();
  if (normalized === 'TELEBE' || normalized === 'STUDENT') return 'TELEBE';
  if (normalized === 'ISCI' || normalized === 'WORKING') return 'ISCI';
  if (normalized === 'DIGER' || normalized === 'OTHER' || normalized === 'GRADUATE') return 'DIGER';
  return 'TELEBE';
};

const normalizeLanguageCode = (raw?: string): 'az' | 'en' | 'ru' => {
  const code = raw?.trim().slice(0, 2).toLowerCase();
  if (code === 'en' || code === 'ru' || code === 'az') return code;
  return 'az';
};

const toBackendLanguage = (code: 'az' | 'en' | 'ru'): ProfileLanguage => {
  if (code === 'en') return 'EN';
  if (code === 'ru') return 'RU';
  return 'AZ';
};

export const ProfilePage = () => {
  const { t, i18n } = useTranslation();
  const { data: user } = useCurrentUser();

  const uploadPhotoMutation = useUploadProfilePhoto();
  const deletePhotoMutation = useDeleteProfilePhoto();
  const updateNameMutation = useUpdateProfileName();
  const updateEmailMutation = useUpdateProfileEmail();
  const updateStatusMutation = useUpdateProfileStatus();
  const updateLanguageMutation = useUpdateProfileLanguage();
  const changePasswordMutation = useChangePassword();

  const [activeTab, setActiveTab] = useState<'account' | 'security'>('account');

  // Account Form Draft Overrides (null = inherit live value from `user`)
  const [firstNameDraft, setFirstNameDraft] = useState<string | null>(null);
  const [surnameDraft, setSurnameDraft] = useState<string | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempFirstName, setTempFirstName] = useState('');
  const [tempSurname, setTempSurname] = useState('');

  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [tempEmail, setTempEmail] = useState('');

  const [statusDraft, setStatusDraft] = useState<ProfileStatus | null>(null);
  const [isStatusOpen, setIsStatusOpen] = useState(false);

  const [languageDraft, setLanguageDraft] = useState<'az' | 'en' | 'ru' | null>(null);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);

  const [photoOverride, setPhotoOverride] = useState<string | null | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const firstName = firstNameDraft ?? user?.name ?? '';
  const surname = surnameDraft ?? user?.surname ?? '';
  const email = emailDraft ?? user?.email ?? '';
  const status: ProfileStatus = statusDraft ?? normalizeProfileStatus(user?.status);
  const selectedLanguage: 'az' | 'en' | 'ru' =
    languageDraft ??
    (user?.language
      ? normalizeLanguageCode(user.language)
      : normalizeLanguageCode(i18n.resolvedLanguage || i18n.language));
  const rawProfileImage = photoOverride !== undefined ? photoOverride : (user?.profileImageUrl ?? null);
  const profileImage = rawProfileImage ? (resolveMediaUrl(rawProfileImage) ?? null) : null;

  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const accountFeedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const passwordFeedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Security Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const statusOptions: Array<{ key: ProfileStatus; label: string }> = [
    { key: 'TELEBE', label: t('webapp.profile.statusStudent', 'Tələbə') },
    { key: 'ISCI', label: t('webapp.profile.statusWorking', 'İşləyən') },
    { key: 'DIGER', label: t('webapp.profile.statusOther', 'Digər') },
  ];

  const languageOptions: Array<{ code: 'az' | 'en' | 'ru'; name: string }> = [
    { code: 'az', name: 'Azərbaycan dili' },
    { code: 'en', name: 'English' },
    { code: 'ru', name: 'Русский' },
  ];

  const isPhotoBusy = uploadPhotoMutation.isPending || deletePhotoMutation.isPending;
  const isSavingAccount =
    updateNameMutation.isPending ||
    updateEmailMutation.isPending ||
    updateStatusMutation.isPending ||
    updateLanguageMutation.isPending;

  const clearAccountTimers = () => {
    if (accountFeedbackTimeoutRef.current) {
      clearTimeout(accountFeedbackTimeoutRef.current);
      accountFeedbackTimeoutRef.current = null;
    }
  };

  const showAccountFeedback = (message: string) => {
    clearAccountTimers();
    setSaveError(null);
    setSaveFeedback(message);
    accountFeedbackTimeoutRef.current = setTimeout(() => {
      setSaveFeedback(null);
      accountFeedbackTimeoutRef.current = null;
    }, 3500);
  };

  const showAccountError = (message: string) => {
    clearAccountTimers();
    setSaveFeedback(null);
    setSaveError(message);
    accountFeedbackTimeoutRef.current = setTimeout(() => {
      setSaveError(null);
      accountFeedbackTimeoutRef.current = null;
    }, 4500);
  };

  useEffect(() => {
    return () => {
      clearAccountTimers();
      if (passwordFeedbackTimeoutRef.current) {
        clearTimeout(passwordFeedbackTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!user?.language || languageDraft !== null) return;
    const normalizedLang = normalizeLanguageCode(user.language);
    if (normalizeLanguageCode(i18n.resolvedLanguage || i18n.language) !== normalizedLang) {
      i18n.changeLanguage(normalizedLang);
    }
  }, [user?.language, languageDraft, i18n]);

  const displayName = [firstName, surname].filter(Boolean).join(' ').trim();
  const userInitial = (firstName || user?.name || 'U').trim().charAt(0).toUpperCase() || 'U';

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input value so re-selecting the same file triggers onChange again
    e.target.value = '';

    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      showAccountError(t('webapp.profile.photoInvalidType', 'Yalnız PNG və JPG formatları dəstəklənir.'));
      return;
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      showAccountError(t('webapp.profile.photoTooLarge', 'Şəkil ölçüsü 5MB-dan böyük ola bilməz.'));
      return;
    }

    try {
      const updatedProfile = await uploadPhotoMutation.mutateAsync(file);
      setPhotoOverride(resolveMediaUrl(updatedProfile?.profileImageUrl) ?? null);
      showAccountFeedback(t('webapp.profile.photoUploaded', 'Profil şəkli uğurla yeniləndi!'));
    } catch (err) {
      showAccountError(
        extractApiErrorMessage(err, t('webapp.profile.photoError', 'Şəkli yeniləmək mümkün olmadı.'))
      );
    }
  };

  const handleRemoveImage = async () => {
    if (isPhotoBusy) return;

    try {
      await deletePhotoMutation.mutateAsync();
      setPhotoOverride(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      showAccountFeedback(t('webapp.profile.photoDeleted', 'Profil şəkli silindi.'));
    } catch (err) {
      showAccountError(
        extractApiErrorMessage(err, t('webapp.profile.photoError', 'Şəkli yeniləmək mümkün olmadı.'))
      );
    }
  };

  const handleSaveNameDraft = () => {
    const trimmedFirst = tempFirstName.trim();
    if (!trimmedFirst) {
      showAccountError(t('webapp.profile.errorNameRequired', 'Ad sahəsi boş ola bilməz.'));
      return;
    }
    setFirstNameDraft(trimmedFirst);
    setSurnameDraft(tempSurname.trim());
    setIsEditingName(false);
    setSaveError(null);
  };

  const handleCancelNameDraft = () => {
    setTempFirstName(firstName);
    setTempSurname(surname);
    setIsEditingName(false);
  };

  const handleSaveEmailDraft = () => {
    const trimmedEmail = tempEmail.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      showAccountError(t('webapp.profile.errorInvalidEmail', 'Düzgün e-poçt ünvanı daxil edin.'));
      return;
    }
    setEmailDraft(trimmedEmail);
    setIsEditingEmail(false);
    setSaveError(null);
  };

  const handleCancelEmailDraft = () => {
    setTempEmail(email);
    setIsEditingEmail(false);
  };

  const handleCancelAll = () => {
    setFirstNameDraft(null);
    setSurnameDraft(null);
    setTempFirstName(user?.name || '');
    setTempSurname(user?.surname || '');
    setIsEditingName(false);

    setEmailDraft(null);
    setTempEmail(user?.email || '');
    setIsEditingEmail(false);

    setStatusDraft(null);
    setIsStatusOpen(false);

    if (user?.language) {
      i18n.changeLanguage(normalizeLanguageCode(user.language));
    }
    setLanguageDraft(null);
    setIsLanguageOpen(false);

    clearAccountTimers();
    setSaveFeedback(null);
    setSaveError(null);
  };

  const handleSaveAllChanges = async () => {
    clearAccountTimers();
    setSaveError(null);
    setSaveFeedback(null);

    const effectiveFirstName = (isEditingName ? tempFirstName : firstName).trim();
    const effectiveSurname = (isEditingName ? tempSurname : surname).trim();
    const effectiveEmail = (isEditingEmail ? tempEmail : email).trim();

    const initialFirstName = (user?.name || '').trim();
    const initialSurname = (user?.surname || '').trim();
    const initialEmail = (user?.email || '').trim();
    const initialStatus = user?.status ? normalizeProfileStatus(user.status) : null;
    const initialBackendLang = user?.language ? toBackendLanguage(normalizeLanguageCode(user.language)) : null;
    const currentBackendLang = toBackendLanguage(selectedLanguage);

    const hasNameChanged = effectiveFirstName !== initialFirstName || effectiveSurname !== initialSurname;
    const hasEmailChanged = effectiveEmail !== initialEmail;
    const hasStatusChanged = initialStatus !== null ? status !== initialStatus : statusDraft !== null;
    const hasLanguageChanged = initialBackendLang !== null ? currentBackendLang !== initialBackendLang : languageDraft !== null;

    if (hasNameChanged && !effectiveFirstName) {
      showAccountError(t('webapp.profile.errorNameRequired', 'Ad sahəsi boş ola bilməz.'));
      return;
    }

    if (hasEmailChanged && !EMAIL_REGEX.test(effectiveEmail)) {
      showAccountError(t('webapp.profile.errorInvalidEmail', 'Düzgün e-poçt ünvanı daxil edin.'));
      return;
    }

    if (!hasNameChanged && !hasEmailChanged && !hasStatusChanged && !hasLanguageChanged) {
      setIsEditingName(false);
      setIsEditingEmail(false);
      showAccountFeedback(t('webapp.profile.changesSaved', 'Dəyişikliklər uğurla yadda saxlanıldı!'));
      return;
    }

    try {
      if (hasNameChanged) {
        const updated = await updateNameMutation.mutateAsync({
          name: effectiveFirstName,
          surname: effectiveSurname,
        });
        setFirstNameDraft(null);
        setSurnameDraft(null);
        setTempFirstName(updated?.name ?? effectiveFirstName);
        setTempSurname(updated?.surname ?? effectiveSurname);
        setIsEditingName(false);
      }

      if (hasEmailChanged) {
        const updated = await updateEmailMutation.mutateAsync({
          newEmail: effectiveEmail,
        });
        setEmailDraft(null);
        setTempEmail(updated?.email ?? effectiveEmail);
        setIsEditingEmail(false);
      }

      if (hasStatusChanged) {
        await updateStatusMutation.mutateAsync({ status });
        setStatusDraft(null);
      }

      if (hasLanguageChanged) {
        await updateLanguageMutation.mutateAsync({
          language: currentBackendLang,
        });
        setLanguageDraft(null);
      }

      showAccountFeedback(t('webapp.profile.changesSaved', 'Dəyişikliklər uğurla yadda saxlanıldı!'));
    } catch (err) {
      showAccountError(
        extractApiErrorMessage(err, t('webapp.profile.saveError', 'Dəyişiklikləri yadda saxlamaq mümkün olmadı.'))
      );
    }
  };

  const handleCancelPasswordChange = () => {
    if (passwordFeedbackTimeoutRef.current) {
      clearTimeout(passwordFeedbackTimeoutRef.current);
      passwordFeedbackTimeoutRef.current = null;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordStatus(null);
  };

  const handleSavePasswordChange = async (e?: FormEvent) => {
    e?.preventDefault();
    if (passwordFeedbackTimeoutRef.current) {
      clearTimeout(passwordFeedbackTimeoutRef.current);
      passwordFeedbackTimeoutRef.current = null;
    }
    setPasswordStatus(null);

    if (!currentPassword) {
      setPasswordStatus({ type: 'error', message: t('webapp.profile.errorCurrentReq', 'Hazırkı şifrə tələb olunur') });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordStatus({ type: 'error', message: t('webapp.profile.errorMinLength', 'Şifrə ən az 8 simvol olmalıdır') });
      return;
    }
    if (newPassword.length > 50) {
      setPasswordStatus({ type: 'error', message: t('webapp.profile.errorMaxLength', 'Şifrə ən çox 50 simvol ola bilər.') });
      return;
    }
    if (!PASSWORD_PATTERN.test(newPassword)) {
      setPasswordStatus({
        type: 'error',
        message: t(
          'webapp.profile.errorPasswordPattern',
          'Şifrədə ən azı bir böyük hərf, bir kiçik hərf və bir rəqəm olmalıdır.'
        ),
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', message: t('webapp.profile.errorMismatch', 'Şifrələr uyğun gəlmir') });
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({
        oldPassword: currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStatus({ type: 'success', message: t('webapp.profile.passwordSuccess', 'Şifrə uğurla yeniləndi') });
      passwordFeedbackTimeoutRef.current = setTimeout(() => {
        setPasswordStatus(null);
        passwordFeedbackTimeoutRef.current = null;
      }, 4000);
    } catch (err) {
      setPasswordStatus({
        type: 'error',
        message: extractApiErrorMessage(
          err,
          t('webapp.profile.passwordError', 'Xəta baş verdi. Zəhmət olmasa yenidən cəhd edin.')
        ),
      });
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <LandingNavbar activePage="profile" />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-8">
        {/* Page Header */}
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl sm:text-5xl font-light font-sans text-white tracking-tight">
            {t('webapp.profile.title', 'Profiliniz')}
          </h1>
          <p className="text-white/70 text-sm sm:text-base">
            {t('webapp.profile.subtitle', 'Şəxsi məlumatlarınızı və təhlükəsizlik ayarlarınızı idarə edin.')}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-3 p-1.5 rounded-2xl bg-white/5 border border-white/10 w-fit backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'account'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-900/40'
                : 'text-white/70 hover:text-white hover:bg-white/5'
            }`}
          >
            <AppIcon icon="lucide:user" size={18} />
            <span>{t('webapp.profile.account', 'Hesabınız')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'security'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-900/40'
                : 'text-white/70 hover:text-white hover:bg-white/5'
            }`}
          >
            <AppIcon icon="lucide:lock" size={18} />
            <span>{t('webapp.profile.security', 'Təhlükəsizlik')}</span>
          </button>
        </div>

        {/* Tab 1: Account Details */}
        {activeTab === 'account' && (
          <div className="w-full bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl shadow-2xl p-6 sm:p-10 flex flex-col gap-8">
            <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
              {t('webapp.profile.accountDetails', 'Hesab məlumatları')}
            </h2>

            {/* Profile Picture Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-white/10 pb-8">
              <div className="flex items-center gap-5">
                <div className="relative">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-purple-700 to-teal-400 text-white text-3xl font-bold flex items-center justify-center overflow-hidden shadow-xl border-2 border-white/20 shrink-0 relative">
                    {profileImage ? (
                      <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <span>{userInitial}</span>
                    )}
                    {isPhotoBusy && (
                      <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                        <AppIcon icon="lucide:loader-2" size={22} className="animate-spin text-white" />
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isPhotoBusy}
                    className="absolute -bottom-1 -right-1 w-8 h-8 bg-[#03C6B2] text-[#111] rounded-full shadow-lg flex items-center justify-center hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                    title={t('webapp.profile.changePicture', 'Şəkli dəyiş')}
                  >
                    <AppIcon icon="lucide:camera" size={15} />
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    accept="image/png, image/jpeg"
                    disabled={isPhotoBusy}
                    className="hidden"
                  />
                </div>

                <div className="flex flex-col">
                  <span className="text-base font-semibold text-white">
                    {t('webapp.profile.profilePicture', 'Profil şəkli')}
                  </span>
                  <span className="text-xs text-white/60 mt-0.5">
                    {t('webapp.profile.pictureLimit', 'PNG, JPG (Maks. 5MB)')}
                  </span>
                </div>
              </div>

              {profileImage && (
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  disabled={isPhotoBusy}
                  className="flex items-center gap-2 text-rose-400 hover:text-rose-300 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold transition-colors cursor-pointer self-start sm:self-center"
                >
                  {deletePhotoMutation.isPending ? (
                    <AppIcon icon="lucide:loader-2" size={16} className="animate-spin" />
                  ) : (
                    <AppIcon icon="lucide:trash-2" size={16} />
                  )}
                  <span>{t('webapp.profile.deletePicture', 'Şəkli sil')}</span>
                </button>
              )}
            </div>

            {/* Name Field */}
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-6">
              <div className="flex flex-col flex-1">
                <span className="text-xs text-white/60 font-medium mb-1.5">{t('webapp.profile.name', 'Ad və Soyad')}</span>
                {isEditingName ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-xl">
                    <input
                      type="text"
                      value={tempFirstName}
                      onChange={(e) => setTempFirstName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveNameDraft();
                        if (e.key === 'Escape') handleCancelNameDraft();
                      }}
                      placeholder={t('webapp.profile.firstName', 'Ad')}
                      autoComplete="given-name"
                      className="w-full bg-white/5 border border-white/20 rounded-xl px-4 py-2.5 text-base font-medium text-white placeholder-white/35 outline-none focus:border-[#03C6B2]"
                      autoFocus
                    />
                    <input
                      type="text"
                      value={tempSurname}
                      onChange={(e) => setTempSurname(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveNameDraft();
                        if (e.key === 'Escape') handleCancelNameDraft();
                      }}
                      placeholder={t('webapp.profile.surname', 'Soyad')}
                      autoComplete="family-name"
                      className="w-full bg-white/5 border border-white/20 rounded-xl px-4 py-2.5 text-base font-medium text-white placeholder-white/35 outline-none focus:border-[#03C6B2]"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleSaveNameDraft}
                        className="p-2.5 bg-[#03C6B2] text-[#111] rounded-xl hover:opacity-90 transition-colors cursor-pointer"
                        title={t('webapp.profile.save', 'Yadda saxla')}
                      >
                        <AppIcon icon="lucide:check" size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelNameDraft}
                        className="p-2.5 bg-white/10 text-white/80 rounded-xl hover:bg-white/20 transition-colors cursor-pointer"
                        title={t('webapp.profile.cancel', 'Ləğv et')}
                      >
                        <AppIcon icon="lucide:x" size={18} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className="text-lg font-medium text-white">
                    {displayName || '—'}
                  </span>
                )}
              </div>

              {!isEditingName && (
                <button
                  type="button"
                  onClick={() => {
                    setTempFirstName(firstName);
                    setTempSurname(surname);
                    setIsEditingName(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-white/20 text-white/90 hover:bg-white/10 text-sm font-semibold transition-all cursor-pointer shrink-0"
                >
                  {t('webapp.profile.edit', 'Redaktə et')}
                </button>
              )}
            </div>

            {/* Email Field */}
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-6">
              <div className="flex flex-col flex-1">
                <span className="text-xs text-white/60 font-medium mb-1.5">{t('webapp.profile.email', 'E-poçt ünvanı')}</span>
                {isEditingEmail ? (
                  <div className="flex items-center gap-3 max-w-md">
                    <input
                      type="email"
                      value={tempEmail}
                      onChange={(e) => setTempEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEmailDraft();
                        if (e.key === 'Escape') handleCancelEmailDraft();
                      }}
                      autoComplete="email"
                      className="w-full bg-white/5 border border-white/20 rounded-xl px-4 py-2.5 text-base font-medium text-white outline-none focus:border-[#03C6B2]"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleSaveEmailDraft}
                      className="p-2.5 bg-[#03C6B2] text-[#111] rounded-xl hover:opacity-90 transition-colors cursor-pointer shrink-0"
                      title={t('webapp.profile.save', 'Yadda saxla')}
                    >
                      <AppIcon icon="lucide:check" size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelEmailDraft}
                      className="p-2.5 bg-white/10 text-white/80 rounded-xl hover:bg-white/20 transition-colors cursor-pointer shrink-0"
                      title={t('webapp.profile.cancel', 'Ləğv et')}
                    >
                      <AppIcon icon="lucide:x" size={18} />
                    </button>
                  </div>
                ) : (
                  <span className="text-lg font-medium text-white break-all">
                    {email || '—'}
                  </span>
                )}
              </div>

              {!isEditingEmail && (
                <button
                  type="button"
                  onClick={() => {
                    setTempEmail(email);
                    setIsEditingEmail(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-white/20 text-white/90 hover:bg-white/10 text-sm font-semibold transition-all cursor-pointer shrink-0"
                >
                  {t('webapp.profile.edit', 'Redaktə et')}
                </button>
              )}
            </div>

            {/* Status Dropdown */}
            <div className="flex flex-col max-w-md relative">
              <label className="text-xs text-white/60 font-medium mb-1.5">{t('webapp.profile.status', 'Statusunuz')}</label>
              <button
                type="button"
                onClick={() => setIsStatusOpen(!isStatusOpen)}
                className="w-full bg-white/5 hover:bg-white/10 border border-white/15 rounded-2xl px-4 py-3.5 flex items-center justify-between cursor-pointer transition-colors text-left"
              >
                <span className="text-base font-medium text-white">
                  {statusOptions.find((s) => s.key === status)?.label || status}
                </span>
                <AppIcon
                  icon="lucide:chevron-down"
                  size={18}
                  className={`text-white/60 transition-transform duration-200 ${isStatusOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isStatusOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#1b0b38]/95 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl z-20 overflow-hidden py-1">
                  {statusOptions.map((opt) => (
                    <button
                      type="button"
                      key={opt.key}
                      onClick={() => {
                        setStatusDraft(opt.key);
                        setIsStatusOpen(false);
                      }}
                      className={`w-full px-4 py-3 text-sm font-medium cursor-pointer transition-colors flex items-center justify-between text-left ${
                        status === opt.key ? 'bg-purple-600/30 text-[#03C6B2] font-semibold' : 'text-white/80 hover:bg-white/10'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {status === opt.key && <AppIcon icon="lucide:check" size={16} className="text-[#03C6B2]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Language Selector */}
            <div className="flex flex-col max-w-md relative">
              <label className="text-xs text-white/60 font-medium mb-1.5">{t('webapp.profile.language', 'İstifadəçi dili')}</label>
              <button
                type="button"
                onClick={() => setIsLanguageOpen(!isLanguageOpen)}
                className="w-full bg-white/5 hover:bg-white/10 border border-white/15 rounded-2xl px-4 py-3.5 flex items-center justify-between cursor-pointer transition-colors text-left"
              >
                <span className="text-base font-medium text-white">
                  {languageOptions.find((l) => l.code === selectedLanguage)?.name || 'Azərbaycan dili'}
                </span>
                <AppIcon
                  icon="lucide:chevron-down"
                  size={18}
                  className={`text-white/60 transition-transform duration-200 ${isLanguageOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isLanguageOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#1b0b38]/95 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl z-20 overflow-hidden py-1">
                  {languageOptions.map((opt) => (
                    <button
                      type="button"
                      key={opt.code}
                      onClick={() => {
                        setLanguageDraft(opt.code);
                        i18n.changeLanguage(opt.code);
                        setIsLanguageOpen(false);
                      }}
                      className={`w-full px-4 py-3 text-sm font-medium cursor-pointer transition-colors flex items-center justify-between text-left ${
                        selectedLanguage === opt.code ? 'bg-purple-600/30 text-[#03C6B2] font-semibold' : 'text-white/80 hover:bg-white/10'
                      }`}
                    >
                      <span>{opt.name}</span>
                      {selectedLanguage === opt.code && <AppIcon icon="lucide:check" size={16} className="text-[#03C6B2]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Feedback Notifications */}
            {saveFeedback && (
              <div
                role="status"
                className="text-sm text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 py-3 px-4 rounded-2xl font-medium"
              >
                {saveFeedback}
              </div>
            )}
            {saveError && (
              <div
                role="alert"
                className="text-sm text-rose-300 bg-rose-950/40 border border-rose-500/30 py-3 px-4 rounded-2xl font-medium"
              >
                {saveError}
              </div>
            )}

            {/* Actions Bar */}
            <div className="flex items-center justify-end gap-4 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={handleCancelAll}
                disabled={isSavingAccount}
                className="px-6 py-3 rounded-2xl border border-white/20 text-white/80 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold transition-colors cursor-pointer"
              >
                {t('webapp.profile.cancel', 'Ləğv et')}
              </button>
              <button
                type="button"
                onClick={handleSaveAllChanges}
                disabled={isSavingAccount}
                className="group relative px-8 py-3 rounded-2xl bg-[#4A148F] hover:bg-[#5b1ab0] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#4A148F] disabled:shadow-none disabled:active:scale-100 text-white text-sm font-semibold transition-all duration-300 ease-out active:scale-[0.98] shadow-[0_4px_20px_rgba(74,20,143,0.45)] cursor-pointer flex items-center justify-center gap-2 overflow-hidden"
              >
                {/* Animated Border */}
                <div
                  className="absolute inset-0 rounded-2xl pointer-events-none overflow-hidden"
                  style={{
                    padding: '2px',
                    WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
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

                <span className="relative z-10 flex items-center gap-2">
                  {isSavingAccount && <AppIcon icon="lucide:loader-2" size={16} className="animate-spin" />}
                  <span>{t('webapp.profile.saveChanges', 'Yadda saxla')}</span>
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Security */}
        {activeTab === 'security' && (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
              {/* Change Password Card */}
              <form
                onSubmit={handleSavePasswordChange}
                noValidate
                className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-6 sm:p-10 shadow-2xl flex flex-col justify-between"
              >
                <div className="flex flex-col gap-6">
                  <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                    {t('webapp.profile.changePasswordTitle', 'Şifrəni Dəyiş')}
                  </h2>

                  {/* Current Password */}
                  <div>
                    <label
                      htmlFor="profile-current-password"
                      className="text-xs text-white/60 font-medium mb-1.5 block"
                    >
                      {t('webapp.profile.currentPassword', 'Hazırkı şifrə')}
                    </label>
                    <div className="w-full bg-white/5 border border-white/20 rounded-2xl px-4 py-3 flex items-center justify-between focus-within:border-[#03C6B2] transition-colors">
                      <input
                        id="profile-current-password"
                        type={showCurrentPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full outline-none text-white font-medium placeholder-white/30 text-sm sm:text-base bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="text-white/60 hover:text-white transition-colors ml-2 cursor-pointer"
                      >
                        {showCurrentPassword ? <AppIcon icon="lucide:eye-off" size={18} /> : <AppIcon icon="lucide:eye" size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label
                      htmlFor="profile-new-password"
                      className="text-xs text-white/60 font-medium mb-1.5 block"
                    >
                      {t('webapp.profile.newPassword', 'Yeni şifrə')}
                    </label>
                    <div className="w-full bg-white/5 border border-white/20 rounded-2xl px-4 py-3 flex items-center justify-between focus-within:border-[#03C6B2] transition-colors">
                      <input
                        id="profile-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        placeholder={t('webapp.profile.newPasswordPlaceholder', 'Ən azı 8 simvol')}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full outline-none text-white font-medium placeholder-white/30 text-sm sm:text-base bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="text-white/60 hover:text-white transition-colors ml-2 cursor-pointer"
                      >
                        {showNewPassword ? <AppIcon icon="lucide:eye-off" size={18} /> : <AppIcon icon="lucide:eye" size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm New Password */}
                  <div>
                    <label
                      htmlFor="profile-confirm-password"
                      className="text-xs text-white/60 font-medium mb-1.5 block"
                    >
                      {t('webapp.profile.confirmNewPassword', 'Yeni şifrəni təsdiqləyin')}
                    </label>
                    <div className="w-full bg-white/5 border border-white/20 rounded-2xl px-4 py-3 flex items-center justify-between focus-within:border-[#03C6B2] transition-colors">
                      <input
                        id="profile-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder={t('webapp.profile.confirmNewPasswordPlaceholder', 'Şifrəni təkrar daxil edin')}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full outline-none text-white font-medium placeholder-white/30 text-sm sm:text-base bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-white/60 hover:text-white transition-colors ml-2 cursor-pointer"
                      >
                        {showConfirmPassword ? <AppIcon icon="lucide:eye-off" size={18} /> : <AppIcon icon="lucide:eye" size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* Password status feedback */}
                  {passwordStatus && (
                    <div
                      role={passwordStatus.type === 'error' ? 'alert' : 'status'}
                      className={`text-xs py-3 px-4 rounded-xl font-medium ${
                        passwordStatus.type === 'success'
                          ? 'text-emerald-300 bg-emerald-950/40 border border-emerald-500/30'
                          : 'text-rose-300 bg-rose-950/40 border border-rose-500/30'
                      }`}
                    >
                      {passwordStatus.message}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-4 mt-8 pt-6 border-t border-white/10">
                  <button
                    type="button"
                    onClick={handleCancelPasswordChange}
                    disabled={changePasswordMutation.isPending}
                    className="px-5 py-2.5 rounded-xl text-white/70 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm font-semibold cursor-pointer"
                  >
                    {t('webapp.profile.cancel', 'Ləğv et')}
                  </button>
                  <button
                    type="submit"
                    disabled={changePasswordMutation.isPending}
                    className="group relative px-6 py-3 rounded-2xl bg-[#4A148F] hover:bg-[#5b1ab0] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#4A148F] disabled:shadow-none disabled:active:scale-100 text-white font-semibold text-sm transition-all duration-300 ease-out active:scale-[0.98] shadow-[0_4px_20px_rgba(74,20,143,0.45)] cursor-pointer flex items-center justify-center gap-2 overflow-hidden"
                  >
                    {/* Animated Border */}
                    <div
                      className="absolute inset-0 rounded-2xl pointer-events-none overflow-hidden"
                      style={{
                        padding: '2px',
                        WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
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

                    <span className="relative z-10 flex items-center gap-2">
                      {changePasswordMutation.isPending && <AppIcon icon="lucide:loader-2" size={16} className="animate-spin" />}
                      <span>{t('webapp.profile.updatePassword', 'Şifrəni yenilə')}</span>
                    </span>
                  </button>
                </div>
              </form>

              {/* Security Info Cards */}
              <div className="flex flex-col gap-6 w-full">
                <div className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-6 text-left flex flex-col gap-4 shadow-xl">
                  <div className="flex items-center gap-2.5 text-white font-semibold text-base">
                    <AppIcon icon="lucide:shield-check" size={20} className="text-[#03C6B2]" />
                    <span>{t('webapp.profile.securityRules', 'Təhlükəsizlik qaydaları')}</span>
                  </div>

                  <ul className="flex flex-col gap-3 text-sm text-white/80 font-medium">
                    <li className="flex items-start gap-2.5">
                      <AppIcon icon="lucide:check" size={16} className="text-[#03C6B2] mt-0.5 shrink-0" />
                      <span>{t('webapp.profile.rule1', 'Ən azı 8 simvoldan ibarət olmalıdır')}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <AppIcon icon="lucide:check" size={16} className="text-[#03C6B2] mt-0.5 shrink-0" />
                      <span>{t('webapp.profile.rule2', 'Böyük və kiçik hərflərdən istifadə edin')}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <AppIcon icon="lucide:check" size={16} className="text-[#03C6B2] mt-0.5 shrink-0" />
                      <span>{t('webapp.profile.rule3', 'Ən az bir rəqəm və xüsusi simvol əlavə edin')}</span>
                    </li>
                  </ul>
                </div>

                <div className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-6 text-left flex flex-col gap-3 shadow-xl">
                  <h3 className="text-white font-semibold text-base">
                    {t('webapp.profile.privacyInfo', 'Məxfilik məlumatı')}
                  </h3>
                  <p className="text-sm text-white/70 font-normal leading-relaxed">
                    {t('webapp.profile.privacyDesc', 'Şəxsi məlumatlarınız və seans qeydləriniz tam şifrələnmiş şəkildə qorunur və heç kimlə paylaşılmır.')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};
