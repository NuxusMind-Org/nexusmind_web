import { useTranslation } from 'react-i18next';
import { ComingSoonCard } from '../ComingSoonCard';

export const TrainingsComingSoon = () => {
  const { t } = useTranslation();

  return (
    <ComingSoonCard
      title={t('trainings.comingSoonTitle', 'Tezliklə')}
      description={t(
        'trainings.comingSoonDesc',
        'Peşəkar psixoloqlarımızın rəhbərliyi ilə onlayn və əyani təlimlər bölməsi tezliklə istifadəyə veriləcək. Yeniliklərdən xəbərdar olmaq üçün bizi izləyin.'
      )}
    />
  );
};
