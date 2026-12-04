import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { agentLinks, agentPrompt, studentMessage, teacherPrompt } from '../agentMessage';
import { api, unwrap } from '../api/client';
import { useToast } from '../components/Toast';
import { PageHead } from '../components/ui';

/** How students practise with their own AI agent, with a message to send them. */
export function AgentsPage() {
  const toast = useToast();
  const info = useQuery({ queryKey: ['info'], queryFn: () => unwrap(api.GET('/v1/info')), staleTime: Infinity });
  const links = agentLinks(window.location.origin, info.data);
  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(() => toast.ok(`${what} copied`), toast.fail);

  return (
    <div className="stack">
      <PageHead
        title="AI agents"
        sub="Students can practise between lessons with their own AI agent. You see everything it does: the exercises it makes, why, and every answer."
      />
      <div className="layout main-side">
        <section className="card stack" style={{ gap: 14 }}>
          <div className="card-head" style={{ margin: 0 }}>
            <h2>Message for students</h2>
            <button className="btn accent small" onClick={() => copy(studentMessage(links), 'Message')}>
              Copy message
            </button>
          </div>
          <p className="muted small">Send it by e-mail or chat. The links point to this app and its API.</p>
          <div className="stack" style={{ gap: 12 }}>
            <h3>Practise with your own AI agent</h3>
            <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 12 }}>
              <li>
                Sign in at <a href={links.webUrl}>{links.webUrl}</a> with Google, go to <b>Profile → API keys</b>,
                create a key called e.g. “Claude agent” and copy it (it’s shown only once).
              </li>
              <li>
                Give your agent this prompt, with your key in place of <code>&lt;KEY&gt;</code>:
                <pre className="prompt-box">{agentPrompt(links)}</pre>
                <button className="btn ghost small" onClick={() => copy(agentPrompt(links), 'Prompt')}>
                  Copy prompt only
                </button>
              </li>
              <li>Keep your key private. If you lose it or stop using an agent, revoke the key in Profile.</li>
            </ol>
            <p className="small muted">
              Your agent needs to be able to make web requests (for example Claude Code, or Claude or ChatGPT with web
              access or actions).
            </p>
          </div>
        </section>
        <div className="stack">
          <section className="card">
            <h3>What a student’s agent can do</h3>
            <ul className="list small">
              <li>Read the student’s own progress, mistakes and assignments</li>
              <li>Go through their assigned exercises and readings, asking the questions one by one</li>
              <li>Submit their answers exactly as given, then go through the mistakes and your feedback</li>
              <li>Explain words in readings, add them to their vocabulary and practise them</li>
              <li>Only if they ask for more: one short extra exercise a day, visible to you with its reason</li>
              <li>
                <span className="muted">It can’t</span> see other students, change their level or your notes, or assign
                work to anyone else
              </li>
            </ul>
          </section>
          <section className="card">
            <h3>Links</h3>
            <dl className="answer-line small" style={{ gridTemplateColumns: '110px 1fr' }}>
              <dt>Student guide</dt>
              <dd>
                <a href={links.studentGuideUrl}>{links.studentGuideUrl}</a>
                <div className="muted">Doing and checking assigned work, readings, vocabulary</div>
              </dd>
              <dt>Teacher guide</dt>
              <dd>
                <a href={links.teacherGuideUrl}>{links.teacherGuideUrl}</a>
                <div className="muted">Analysing students, writing and assigning exercises, grading</div>
              </dd>
              <dt>API</dt>
              <dd>
                <a href={links.apiUrl}>{links.apiUrl}</a>
              </dd>
              {info.data?.docs_url && (
                <>
                  <dt>API docs</dt>
                  <dd>
                    <a href={info.data.docs_url}>{info.data.docs_url}</a>
                  </dd>
                </>
              )}
              {info.data?.openapi_url && (
                <>
                  <dt>OpenAPI</dt>
                  <dd>
                    <a href={info.data.openapi_url}>{info.data.openapi_url}</a>
                    <div className="muted">e.g. for a custom GPT’s actions, with Bearer authentication</div>
                  </dd>
                </>
              )}
            </dl>
          </section>
          <section className="card">
            <h3>Your own agent</h3>
            <p className="small">
              Create a key in your <Link to="/profile">Profile</Link> and give your agent this prompt. It follows the
              teacher guide: with your key it can read every student’s context, prepare and assign exercises, and help
              grade open answers.
            </p>
            <pre className="prompt-box">{teacherPrompt(links)}</pre>
            <button className="btn ghost small" onClick={() => copy(teacherPrompt(links), 'Prompt')}>
              Copy prompt
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
