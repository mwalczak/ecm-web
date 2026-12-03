import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../api/client';
import { LANGS, setLang, t, useLang, type Lang } from '../i18n';
import { useToast } from './Toast';

/** "English | Polski". Signed in, the choice is saved to the account, so it follows the student to other devices. */
export function LanguageSwitch({ save }: { save?: boolean }) {
  const lang = useLang();
  const toast = useToast();
  const client = useQueryClient();
  const update = useMutation({
    mutationFn: (ui_language: Lang) => unwrap(api.PATCH('/v1/me', { body: { ui_language } })),
    onSuccess: (me) => {
      client.setQueriesData({ queryKey: ['me'] }, me);
      setLang(me.ui_language as Lang);
    },
    onError: toast.fail,
  });
  return (
    <div className="row lang-switch" role="group" aria-label={t('Language')}>
      {LANGS.map((l) => (
        <button
          key={l.value}
          type="button"
          lang={l.value}
          className={`btn small ${lang === l.value ? '' : 'ghost'}`}
          aria-pressed={lang === l.value}
          disabled={update.isPending}
          onClick={() => (save ? update.mutate(l.value) : setLang(l.value))}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
