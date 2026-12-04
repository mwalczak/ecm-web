import { describe, expect, it } from 'vitest';
import { agentLinks, agentPrompt, studentMessage, teacherPrompt } from './agentMessage';

describe('agent message', () => {
  it('uses the API addresses it is given', () => {
    const links = agentLinks('https://web.test', {
      api_url: 'https://api.test',
      student_guide_url: 'https://api.test/skills/ecm-student/SKILL.md',
      teacher_guide_url: 'https://api.test/skills/ecm-teacher/SKILL.md',
    });
    expect(links).toEqual({
      webUrl: 'https://web.test',
      apiUrl: 'https://api.test',
      studentGuideUrl: 'https://api.test/skills/ecm-student/SKILL.md',
      teacherGuideUrl: 'https://api.test/skills/ecm-teacher/SKILL.md',
    });
    const message = studentMessage(links);
    expect(message).toContain('Sign in at https://web.test with Google');
    expect(message).toContain('Use the ECM API at https://api.test with the header');
    expect(message).toContain('read and follow the guide at https://api.test/skills/ecm-student/SKILL.md.');
    expect(message).toContain(agentPrompt(links));
    expect(teacherPrompt(links)).toContain('https://api.test/skills/ecm-teacher/SKILL.md');
  });

  it('falls back to the API behind the web app', () => {
    expect(agentLinks('https://web.test', { api_url: null })).toEqual({
      webUrl: 'https://web.test',
      apiUrl: 'https://web.test/api',
      studentGuideUrl: 'https://web.test/api/skills/ecm-student/SKILL.md',
      teacherGuideUrl: 'https://web.test/api/skills/ecm-teacher/SKILL.md',
    });
  });
});
