/** The addresses a student needs to practise with their own AI agent. */
export interface AgentLinks {
  /** The web app, where students sign in and create keys. */
  webUrl: string;
  /** The API their agent calls. */
  apiUrl: string;
  /** The guide their agent follows. */
  guideUrl: string;
}

/** Fills in missing API addresses: without a configured public URL the API is reached through the web app's /api. */
export function agentLinks(
  webUrl: string,
  info?: { api_url?: string | null; agent_guide_url?: string | null } | null,
): AgentLinks {
  const apiUrl = info?.api_url ?? `${webUrl}/api`;
  return { webUrl, apiUrl, guideUrl: info?.agent_guide_url ?? `${apiUrl}/skills/ecm-lesson-prep/SKILL.md` };
}

/** The prompt a student gives their agent; `<KEY>` is for them to replace. */
export function agentPrompt({ apiUrl, guideUrl }: AgentLinks): string {
  return [
    `You are my English tutor. Use the ECM API at ${apiUrl} with the header`,
    `"Authorization: Bearer <KEY>". First read and follow the guide at`,
    `${guideUrl}. Then read my learning context`,
    `(GET /v1/students/me/context) and tell me in a few sentences where I make mistakes.`,
    `Make a 10-question exercise for my weakest skill, at my level, with explanations and`,
    `notes for speakers of my native language. Ask me the questions one by one without`,
    `showing the answers, then submit my answers exactly as I gave them and go through my`,
    `mistakes with me.`,
  ].join(' ');
}

/** The whole message for students, as plain text to paste into an e-mail or chat. */
export function studentMessage(links: AgentLinks): string {
  return [
    'Practise with your own AI agent',
    '',
    `1. Sign in at ${links.webUrl} with Google, go to Profile → API keys, create a key called e.g. "Claude agent" and copy it (it's shown only once).`,
    '',
    '2. Give your agent this prompt, with your key in place of <KEY>:',
    '',
    agentPrompt(links),
    '',
    '3. Keep your key private. If you lose it or stop using an agent, revoke the key in Profile.',
    '',
    'Your agent needs to be able to make web requests (for example Claude Code, or Claude or ChatGPT with web access or actions).',
  ].join('\n');
}
