import { describe, expect, it } from 'vitest';
import { agentLinks, agentPrompt, studentMessage } from './agentMessage';

describe('agent message', () => {
  it('uses the API addresses it is given', () => {
    const links = agentLinks('https://web.test', {
      api_url: 'https://api.test',
      agent_guide_url: 'https://api.test/skills/ecm-lesson-prep/SKILL.md',
    });
    expect(links).toEqual({
      webUrl: 'https://web.test',
      apiUrl: 'https://api.test',
      guideUrl: 'https://api.test/skills/ecm-lesson-prep/SKILL.md',
    });
    const message = studentMessage(links);
    expect(message).toContain('Sign in at https://web.test with Google');
    expect(message).toContain('Use the ECM API at https://api.test with the header');
    expect(message).toContain('read and follow the guide at https://api.test/skills/ecm-lesson-prep/SKILL.md.');
    expect(message).toContain(agentPrompt(links));
  });

  it('falls back to the API behind the web app', () => {
    expect(agentLinks('https://web.test', { api_url: null })).toEqual({
      webUrl: 'https://web.test',
      apiUrl: 'https://web.test/api',
      guideUrl: 'https://web.test/api/skills/ecm-lesson-prep/SKILL.md',
    });
  });
});
