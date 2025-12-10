import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { localeAtom, toggleLocaleAtom } from '../atoms/locale';
import { Button } from './Button';

export function LanguageToggle() {
  const { t } = useTranslation();
  const [locale] = useAtom(localeAtom);
  const [, toggleLocale] = useAtom(toggleLocaleAtom);

  return (
    <Button onClick={toggleLocale} variant="ghost">
      {locale === 'en' ? t('language.vietnamese') : t('language.english')}
    </Button>
  );
}