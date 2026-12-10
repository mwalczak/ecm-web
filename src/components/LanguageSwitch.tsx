import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { api, unwrap } from '../api/client';
import { LANGS, setLang, t, useLang, type Lang } from '../i18n';
import { useToast } from './Toast';

/** The Union Jack, drawn small (emoji flags don't show on Windows). */
function UkFlag() {
  const clip = useId();
  return (
    <svg viewBox="0 0 60 30" aria-hidden="true">
      <clipPath id={clip}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${clip})`} stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}

function PlFlag() {
  return (
    <svg viewBox="0 0 16 10" aria-hidden="true">
      <rect width="16" height="10" fill="#fff" />
      <rect y="5" width="16" height="5" fill="#DC143C" />
    </svg>
  );
}

const FLAGS: Record<Lang, () => React.JSX.Element> = { en: UkFlag, pl: PlFlag };

/**
 * Two flags for the interface language. Signed in (`save`), the choice is saved to the account, so it follows the
 * person to other devices.
 */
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
    <div className="flags" role="group" aria-label={t('Language')}>
      {LANGS.map((l) => {
        const Flag = FLAGS[l.value];
        return (
          <button
            key={l.value}
            type="button"
            lang={l.value}
            className="flag"
            aria-label={l.label}
            title={l.label}
            aria-pressed={lang === l.value}
            disabled={update.isPending}
            onClick={() => {
              if (lang === l.value) return;
              setLang(l.value);
              if (save) update.mutate(l.value);
            }}
          >
            <Flag />
          </button>
        );
      })}
    </div>
  );
}
