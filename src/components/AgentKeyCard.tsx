import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { agentLinks, agentPrompt } from '../agentMessage';
import { api, unwrap, type AgentKey } from '../api/client';
import { getKey, getSignInKeyId, setKey } from '../auth';
import { formatDate } from '../format';
import { t } from '../i18n';
import { useToast } from './Toast';
import { Loaded } from './ui';

/** A student's one key for AI agents, inside a prompt ready to paste, with a way to reset it. */
export function AgentKeyCard() {
  const toast = useToast();
  const client = useQueryClient();
  const info = useQuery({ queryKey: ['info'], queryFn: () => unwrap(api.GET('/v1/info')), staleTime: Infinity });
  const links = agentLinks(window.location.origin, info.data);
  const agentKey = useQuery({ queryKey: ['agent-key'], queryFn: () => unwrap(api.GET('/v1/me/agent-key')) });
  const reset = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/me/agent-key')),
    onSuccess: (fresh: AgentKey) => {
      // Signed in here with a key that doesn't expire (e.g. from the welcome e-mail): it was just revoked too.
      if (fresh.key && getKey() && !getSignInKeyId()) setKey(fresh.key);
      client.setQueryData(['agent-key'], fresh);
      toast.ok(t('New key made. The old one no longer works: paste the new prompt into your agent.'));
    },
    onError: toast.fail,
  });
  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(() => toast.ok(what), toast.fail);

  return (
    <section className="card stack" style={{ gap: 12 }}>
      <h3>{t('Your AI agent')}</h3>
      <p className="small muted" style={{ margin: 0 }}>
        {t(
          'Practise between lessons with an AI agent that can browse the web (e.g. Claude or ChatGPT). Copy this prompt and paste it into the agent: your key is already in it.',
        )}
      </p>
      <Loaded query={agentKey}>
        {(k) =>
          k.key ? (
            <>
              <pre className="prompt-box" aria-label={t('Prompt for your agent')}>
                {agentPrompt(links, k.key)}
              </pre>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn accent" onClick={() => copy(agentPrompt(links, k.key!), t('Prompt copied'))}>
                  {t('Copy prompt')}
                </button>
                <button className="btn ghost small" onClick={() => copy(k.key!, t('Key copied'))}>
                  {t('Copy key only')}
                </button>
              </div>
            </>
          ) : (
            <p className="note">{t('Your key can no longer be shown. Reset it to get a new one.')}</p>
          )
        }
      </Loaded>
      <p className="small" style={{ margin: 0 }}>
        {t('The agent follows')} <a href={links.studentGuideUrl}>{t('the full instructions for agents')}</a>.{' '}
        {t(
          'It can do your exercises with you, check your answers, make new exercises on anything you want to practise and build your vocabulary. Your teacher sees everything it does.',
        )}
      </p>
      <div className="hint-box">
        <b>⚠ {t('Keep this key private.')}</b>{' '}
        {t(
          'Anyone who has it can open your profile, see your answers and act as you. Paste it only into agents you trust. If you think it has leaked, reset it: the old key stops working at once.',
        )}
      </div>
      <Loaded query={agentKey}>
        {(k) => (
          <div className="row" style={{ gap: 10 }}>
            <span className="small muted" style={{ flex: 1 }}>
              <code>{k.prefix}…</code> · {t('Created {date}', { date: formatDate(k.created_at) })}
              {k.last_used_at && ` · ${t('last used {date}', { date: formatDate(k.last_used_at) })}`}
            </span>
            <button
              className="btn danger small"
              disabled={reset.isPending}
              onClick={() =>
                confirm(
                  t('Reset your key? Agents using the old one stop working until you give them the new prompt.'),
                ) && reset.mutate()
              }
            >
              {t('Reset key')}
            </button>
          </div>
        )}
      </Loaded>
    </section>
  );
}
