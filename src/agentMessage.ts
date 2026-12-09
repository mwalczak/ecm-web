/** The addresses people need to work with their own AI agent. */
export interface AgentLinks {
  /** The web app, where people sign in and create keys. */
  webUrl: string;
  /** The API their agent calls. */
  apiUrl: string;
  /** The guide a student's agent follows: do assigned work and readings, check it, vocabulary. */
  studentGuideUrl: string;
  /** The guide a teacher's agent follows: analyse, write and assign exercises, grade. */
  teacherGuideUrl: string;
}

type Info = { api_url?: string | null; student_guide_url?: string | null; teacher_guide_url?: string | null };

/** Fills in missing API addresses: without a configured public URL the API is reached through the web app's /api. */
export function agentLinks(webUrl: string, info?: Info | null): AgentLinks {
  const apiUrl = info?.api_url ?? `${webUrl}/api`;
  return {
    webUrl,
    apiUrl,
    studentGuideUrl: info?.student_guide_url ?? `${apiUrl}/skills/ecm-student/SKILL.md`,
    teacherGuideUrl: info?.teacher_guide_url ?? `${apiUrl}/skills/ecm-teacher/SKILL.md`,
  };
}

/** The prompt a student gives their agent, with their key in it (or `<KEY>` for them to replace). */
export function agentPrompt({ apiUrl, studentGuideUrl }: AgentLinks, key = '<KEY>'): string {
  return [
    `You are my English tutor. Use the ECM API at ${apiUrl} with the header`,
    `"Authorization: Bearer ${key}". First read and follow the guide at`,
    `${studentGuideUrl}. Then read my learning context`,
    `(GET /v1/students/me/context), tell me in a few sentences what is due and where I make`,
    `mistakes, and help me do my assigned exercises and readings: ask me the questions one by`,
    `one without showing the answers, submit my answers exactly as I gave them, and go`,
    `through my mistakes with me. When I ask, make new exercises for me on what I want to`,
    `practise (they appear in my app), and add new words to my vocabulary and practise them with me.`,
  ].join(' ');
}

/** The prompt a teacher gives their own agent; `<KEY>` is for them to replace. */
export function teacherPrompt({ apiUrl, teacherGuideUrl }: AgentLinks): string {
  return [
    `You are my teaching assistant. Use the ECM API at ${apiUrl} with the header`,
    `"Authorization: Bearer <KEY>". First read and follow the guide at ${teacherGuideUrl}.`,
    `Then, for the student I name, read their learning context, tell me briefly where they`,
    `make mistakes, and prepare and assign exercises for their next lesson.`,
  ].join(' ');
}

/** The whole message for students, as plain text to paste into an e-mail or chat. */
export function studentMessage(links: AgentLinks): string {
  return [
    'Practise with your own AI agent',
    '',
    `1. Sign in at ${links.webUrl} with Google and open Profile.`,
    '',
    '2. Under "Your AI agent", press "Copy prompt" and paste it into your agent. Your key is already in it.',
    '',
    '3. Keep the prompt private: the key in it opens your account. If it may have leaked, press "Reset key" in Profile.',
    '',
    'Your agent needs to be able to make web requests (for example Claude Code, or Claude or ChatGPT with web access or actions).',
  ].join('\n');
}
