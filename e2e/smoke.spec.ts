import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// Runs against a local API: TEACHER_KEY is a teacher's key (`ecm create-key you@example.com --teacher`).
// Each run makes its own category, exercise and student, so it can run again on the same database.

const teacherKey = process.env.TEACHER_KEY ?? '';
const run = Date.now().toString(36);

async function call(request: APIRequestContext, method: string, path: string, key: string, data?: unknown) {
  const response = await request.fetch(`/api${path}`, {
    method,
    data,
    headers: { authorization: `Bearer ${key}` },
  });
  expect(response.ok(), `${method} ${path}: ${await response.text()}`).toBeTruthy();
  return response.status() === 204 ? null : response.json();
}

/** Signs in and, unless the key is expected to fail, waits until the app has loaded behind the login page. */
async function signIn(page: Page, key: string, { expectOk = true } = {}) {
  await page.goto('/login');
  await page.getByLabel('Your key').fill(key);
  await page.getByRole('button', { name: 'Sign in' }).click();
  if (expectOk) await page.locator('header').waitFor();
}

/** On phones the user's links, "Sign out", teachers' pages and students' Progress and Links are behind Menu. */
async function openMenu(page: Page) {
  await page.locator('header').waitFor();
  const toggle = page.getByRole('button', { name: /Menu/ });
  if (await toggle.isVisible()) await toggle.click();
}

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors, 'no errors in the page').toEqual([]));

test('a student answers an assigned exercise and the teacher reviews it', async ({ page, request }, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const slug = `e2e-${run}-${info.project.name}`;
  await call(request, 'POST', '/v1/categories', teacherKey, { name: `Grammar ${slug}`, slug });
  const student = await call(request, 'POST', '/v1/students', teacherKey, {
    email: `${slug}@example.com`,
    name: 'Ola',
    level: 'C1',
    native_language: 'pl',
    send_key: false,
  });
  const { key: studentKey } = await call(request, 'POST', `/v1/students/${student.id}/keys`, teacherKey, {
    name: 'e2e',
  });
  await call(request, 'POST', '/v1/exercises', teacherKey, {
    category: slug,
    level: 'C1',
    title: `Mixed conditionals ${run}`,
    l1: 'pl',
    items: [
      {
        type: 'multiple_choice',
        skill: 'mixed-conditional',
        prompt: 'If I ___ the job, I would be in Berlin now.',
        options: [{ text: 'took' }, { text: 'had taken' }, { text: 'would take' }],
        correct_option_id: 'b',
        hint: 'The if-part is about the past.',
        explanation: 'Past condition: had + past participle.',
        l1_note: 'Polish uses one form for both.',
      },
      {
        type: 'gap_fill',
        skill: 'mixed-conditional',
        prompt: 'If she ___ (not miss) the train, she would be here.',
        answers: ["hadn't missed", 'had not missed'],
      },
      { type: 'open', prompt: 'Write about a past decision that still affects you.' },
    ],
    assign_to: [student.id],
    due_on: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
    note: 'Before Thursday',
  });

  // The student signs in, finds the exercise and answers it.
  await signIn(page, studentKey);
  await expect(page.getByRole('heading', { name: 'Hello, Ola!' })).toBeVisible();
  await page
    .getByRole('link', { name: `Mixed conditionals ${run}` })
    .first()
    .click();
  await page.getByRole('button', { name: 'Show a hint' }).click();
  await expect(page.getByText('The if-part is about the past.')).toBeVisible();
  await page.getByRole('radio', { name: /would take/ }).click();
  await page.getByRole('textbox').first().fill('Hadn’t missed');
  await page.getByRole('textbox').nth(1).fill("If I hadn't moved, I would be poorer.");
  await info.attach('student-exercise', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Check my answers' }).click();

  await expect(page.getByText('Checked! Your teacher will look at the open answers.')).toBeVisible();
  const attemptPath = new URL(page.url()).pathname;
  await expect(page.getByText('Polish uses one form for both.')).toBeVisible();
  await expect(page.getByText('Wrong')).toBeVisible();
  await info.attach('student-result', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  await openMenu(page);
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.getByText('Mixed conditional', { exact: true }).first()).toBeVisible();

  // The teacher reviews the open answer.
  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, teacherKey);
  await openMenu(page);
  await page.getByRole('link', { name: /^Review/ }).click();
  // Other runs may have attempts waiting too: find this one in the queue, then open it.
  await expect(page.locator(`a[href="${attemptPath}"]`).first()).toBeVisible();
  await page.goto(attemptPath);
  await page.getByRole('button', { name: '✓ Correct' }).nth(2).click();
  await page.getByRole('button', { name: 'Save review' }).click();
  await expect(page.getByText('Reviewed. The assignment is complete.')).toBeVisible();
  await info.attach('teacher-review', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  await page.goto(`/students/${student.id}`);
  await expect(page.getByRole('heading', { name: /Ola/ })).toBeVisible();
  await info.attach('teacher-student', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
});

test('signing in with a wrong key explains why', async ({ page }) => {
  await signIn(page, 'ecm_u_wrong', { expectOk: false });
  await expect(page.getByText('Your key is not valid any more. Sign in again.')).toBeVisible();
});

test('a teacher shares a link with one student, who sees it under Links', async ({ page, request }, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const tag = `${run}-${info.project.name}`;
  const make = async (name: string) => {
    const s = await call(request, 'POST', '/v1/students', teacherKey, {
      email: `link-${name}-${tag}@example.com`,
      name: `${name} ${tag}`,
      level: 'B2',
      send_key: false,
    });
    const { key } = await call(request, 'POST', `/v1/students/${s.id}/keys`, teacherKey, {});
    return { ...s, key };
  };
  const ola = await make('Ola');
  const piotr = await make('Piotr');

  await signIn(page, teacherKey);
  await page.goto('/links');
  await page.getByRole('button', { name: 'Share a link' }).click();
  const form = page.locator('form', { has: page.getByRole('heading', { name: 'Share a link' }) });
  await form.getByLabel('Address').fill(`https://example.org/podcast-${tag}`);
  await form.getByLabel('Title').fill(`Podcast ${tag}`);
  await form.getByLabel('Level').selectOption('B1');
  await form.getByLabel('Up to').selectOption('B2');
  await form.getByLabel('Selected students').check();
  await form.getByRole('checkbox', { name: `Ola ${tag}` }).check();
  await form.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByText('Link shared with 1 student')).toBeVisible();
  await expect(page.locator('article', { hasText: `Podcast ${tag}` }).getByText(`Ola ${tag}`)).toBeVisible();
  await info.attach('teacher-links', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, ola.key);
  await openMenu(page);
  await page.getByRole('link', { name: 'Links', exact: true }).click();
  await expect(page.getByRole('link', { name: `Podcast ${tag} ↗` })).toBeVisible();
  const card = page.locator('article', { hasText: `Podcast ${tag}` });
  await card.getByRole('button', { name: 'Mark as read' }).click();
  await expect(card.getByText('✓ Read')).toBeVisible();
  await info.attach('student-links', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, piotr.key);
  await page.goto('/links');
  await page.getByRole('button', { name: 'All levels' }).click();
  await expect(page.getByRole('heading', { name: 'Links' })).toBeVisible();
  await expect(page.getByText(`Podcast ${tag}`)).toHaveCount(0);
});

test('a teacher assigns to a group, skipping a paused student', async ({ page, request }, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const tag = `${run}-${info.project.name}`;
  const make = async (name: string) =>
    call(request, 'POST', '/v1/students', teacherKey, {
      email: `group-${name}-${tag}@example.com`,
      name: `${name} ${tag}`,
      send_key: false,
    });
  const ania = await make('Ania');
  const bartek = await make('Bartek');
  const exercise = await call(request, 'POST', '/v1/exercises', teacherKey, {
    category: 'grammar',
    level: 'B1',
    title: `Group exercise ${tag}`,
    items: [{ type: 'gap_fill', prompt: 'I ___ (be) here.', answers: ['am'] }],
  });

  await signIn(page, teacherKey);
  await page.goto('/students?tab=groups');
  await page.getByRole('button', { name: 'New group' }).click();
  await page.getByLabel('Name').fill(`Group ${tag}`);
  await page.getByRole('checkbox', { name: `Ania ${tag}` }).check();
  await page.getByRole('checkbox', { name: `Bartek ${tag}` }).check();
  await page.getByRole('button', { name: 'Create group' }).click();
  await expect(page.getByRole('heading', { name: `Group ${tag}` })).toBeVisible();

  // Bartek goes on holiday.
  const bartekRow = page.locator('li', { has: page.getByRole('link', { name: `Bartek ${tag}` }) });
  await bartekRow.getByRole('button', { name: 'Pause' }).click();
  await bartekRow.getByRole('button', { name: `Pause Bartek ${tag}` }).click();
  await expect(bartekRow.getByText('Paused')).toBeVisible();
  await info.attach('group', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  await page.goto(`/exercises/${exercise.id}`);
  await page.getByRole('checkbox', { name: new RegExp(`Group ${tag}`) }).check();
  await page.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(page.getByText('Assigned to 1 student')).toBeVisible();

  const forBartek = await call(request, 'GET', `/v1/assignments?student=${bartek.id}`, teacherKey);
  const forAnia = await call(request, 'GET', `/v1/assignments?student=${ania.id}`, teacherKey);
  expect(forBartek.items).toEqual([]);
  expect(forAnia.items.map((a: { exercise: { title: string } }) => a.exercise.title)).toEqual([
    `Group exercise ${tag}`,
  ]);
});

test('a student switches the app to Polish, and it stays Polish after signing in again', async ({
  page,
  request,
}, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const tag = `${run}-${info.project.name}`;
  const s = await call(request, 'POST', '/v1/students', teacherKey, {
    email: `lang-${tag}@example.com`,
    name: `Kasia ${tag}`,
    level: 'B1',
    send_key: false,
  });
  const { key } = await call(request, 'POST', `/v1/students/${s.id}/keys`, teacherKey, {});

  await signIn(page, key);
  // The flags in the menu bar, on every page.
  await page.getByRole('button', { name: 'Polski' }).click();
  await expect(page.getByRole('heading', { name: `Cześć, Kasia!` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Polski' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await call(request, 'GET', '/v1/me', key)).ui_language).toBe('pl');
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Profil' })).toBeVisible();
  expect((await call(request, 'GET', '/v1/me', key)).ui_language).toBe('pl');

  // On another device (a fresh browser) the account's language applies once signed in.
  await page.evaluate(() => localStorage.clear());
  await signIn(page, key);
  await expect(page.getByRole('heading', { name: `Cześć, Kasia!` })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');

  // And back.
  await page.goto('/profile');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
  await expect.poll(async () => (await call(request, 'GET', '/v1/me', key)).ui_language).toBe('en');
});

test('a student adds key words from a reading to their vocabulary and practises them', async ({
  page,
  request,
}, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const slug = `vocab-${run}-${info.project.name}`;
  await call(request, 'POST', '/v1/categories', teacherKey, { name: `Reading ${slug}`, slug });
  const student = await call(request, 'POST', '/v1/students', teacherKey, {
    email: `${slug}@example.com`,
    name: 'Ola',
    level: 'B2',
    send_key: false,
  });
  const { key } = await call(request, 'POST', `/v1/students/${student.id}/keys`, teacherKey, {});
  const exercise = await call(request, 'POST', '/v1/exercises', teacherKey, {
    category: slug,
    level: 'B2',
    title: `Barbórka ${run}`,
    passage: 'On 4 December miners celebrate Barbórka. Many miners are reluctant to miss the parade.',
    key_words: [
      { word: 'miners', meaning: 'people who work under the ground, digging coal' },
      { word: 'reluctant', meaning: 'not wanting to do something' },
    ],
    items: [{ type: 'gap_fill', prompt: 'Miners celebrate on ___ December.', answers: ['4'] }],
    assign_to: [student.id],
  });

  await signIn(page, key);
  await page.goto(`/exercises/${exercise.id}`);
  await page.getByRole('button', { name: 'reluctant' }).click();
  await expect(page.getByText('not wanting to do something')).toBeVisible();
  await page.getByRole('button', { name: '+ Add to my vocabulary' }).click();
  await expect(page.getByText('✓ In your vocabulary')).toBeVisible();

  await page.goto('/vocabulary');
  await expect(page.getByText('1 word to practise today.')).toBeVisible();
  await expect(page.getByText('“Many miners are reluctant to miss the parade.”')).toBeVisible();
  await page.getByRole('button', { name: 'Practise now' }).click();
  await page.getByRole('button', { name: 'Show the meaning' }).click();
  await page.getByRole('button', { name: 'I remembered' }).click();
  await expect(page.getByText('You remembered 1 of 1.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to my vocabulary' }).click();
  await expect(page.getByText('Nothing to practise today. Add words from readings, or below.')).toBeVisible();

  // Any other word in the reading can be tapped and added too.
  await page.goto(`/exercises/${exercise.id}`);
  const spot = await page.locator('.passage').evaluate((box) => {
    const text = [...box.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.includes('parade'))!;
    const range = document.createRange();
    const at = text.textContent!.indexOf('parade');
    range.setStart(text, at);
    range.setEnd(text, at + 'parade'.length);
    const r = range.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(spot.x, spot.y);
  await expect(page.getByRole('dialog', { name: 'parade' })).toBeVisible();
  await page.getByRole('button', { name: '+ Add to my vocabulary' }).click();
  await expect(page.getByText('✓ In your vocabulary')).toBeVisible();

  // A quiz from the words practised least: "parade" (never practised), not "reluctant".
  await request.fetch('/api/v1/categories', {
    method: 'POST',
    data: { name: 'Vocabulary' },
    headers: { authorization: `Bearer ${teacherKey}` },
  }); // already there after the first run
  await page.goto('/vocabulary');
  await page.getByLabel('Words').fill('1');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'My words: 1 to practise' })).toBeVisible();
  // "parade" came with its sentence from the reading, so it is that sentence with a gap.
  await expect(page.getByText('Complete the sentence: Many miners are reluctant to miss the ___.')).toBeVisible();
  await expect(page.locator('.item')).toHaveCount(1);
  // The gap's word is in the word bank, with another of the student's words; drag it into the gap.
  const bank = page.getByRole('region', { name: 'Word bank' });
  await expect(bank.locator('.chip')).toHaveCount(2);
  const gap = page.locator('[data-gap]');
  await bank.getByRole('button', { name: 'parade' }).dragTo(gap);
  await expect(gap).toHaveValue('parade');
  await expect(bank.getByRole('button', { name: 'parade' })).toHaveClass(/used/);
  // Tapping another word replaces it in the selected gap.
  await bank.getByRole('button', { name: 'reluctant' }).click();
  await expect(gap).toHaveValue('reluctant');

  // The teacher sees them on the student's page.
  const words = await call(request, 'GET', `/v1/students/${student.id}/vocabulary`, teacherKey);
  expect(words.items.map((w: { word: string; stage: number }) => [w.word, w.stage]).sort()).toEqual([
    ['parade', 0],
    ['reluctant', 1],
  ]);
});

test('a student rewrites an answer the teacher marked wrong', async ({ page, request }, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const slug = `rewrite-${run}-${info.project.name}`;
  await call(request, 'POST', '/v1/categories', teacherKey, { name: `Writing ${slug}`, slug });
  const student = await call(request, 'POST', '/v1/students', teacherKey, {
    email: `${slug}@example.com`,
    name: 'Ola',
    level: 'B2',
    send_key: false,
  });
  const { key } = await call(request, 'POST', `/v1/students/${student.id}/keys`, teacherKey, {});
  const exercise = await call(request, 'POST', '/v1/exercises', teacherKey, {
    category: slug,
    level: 'B2',
    title: `Regrets ${run}`,
    items: [{ id: 'w', type: 'open', prompt: 'Write one sentence about a regret.' }],
    assign_to: [student.id],
  });
  const attempt = await call(request, 'POST', `/v1/exercises/${exercise.id}/attempts`, key, {
    answers: [{ item_id: 'w', answer: 'I wish I would study more.' }],
  });
  await call(request, 'PATCH', `/v1/attempts/${attempt.id}`, teacherKey, {
    answers: [{ item_id: 'w', correct: false, feedback: 'After "I wish" use the past perfect.' }],
  });

  // The student finds it on the start page, reads the comment and writes it again.
  await signIn(page, key);
  await expect(page.getByRole('heading', { name: 'Rewrite your answers' })).toBeVisible();
  await page
    .getByRole('link', { name: `Regrets ${run}` })
    .first()
    .click();
  await expect(page.getByText('After "I wish" use the past perfect.')).toBeVisible();
  await page.getByRole('textbox').fill('I wish I had studied more.');
  await page.getByRole('button', { name: 'Send the new answer' }).click();
  await expect(page.getByText('Waiting for teacher')).toBeVisible();
  await page.getByText('Earlier answer (1)').click();
  await expect(page.getByText('I wish I would study more.')).toBeVisible();
  await info.attach('student-rewrite', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  // Back with the teacher, who accepts it.
  const queue = await call(request, 'GET', '/v1/attempts?pending=true&limit=200', teacherKey);
  expect(queue.items.map((a: { id: string }) => a.id)).toContain(attempt.id);
  const done = await call(request, 'PATCH', `/v1/attempts/${attempt.id}`, teacherKey, {
    answers: [{ item_id: 'w', correct: true }],
  });
  expect(done.answers[0]).toMatchObject({ given: 'I wish I had studied more.', correct: true, can_retry: false });
});

test('a new student picks an exercise from the library and does it', async ({ page, request }, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const slug = `e2e-lib-${run}-${info.project.name}`;
  await call(request, 'POST', '/v1/categories', teacherKey, { name: `Library ${slug}`, slug });
  const title = `Library pick ${run} ${info.project.name}`;
  await call(request, 'POST', '/v1/exercises', teacherKey, {
    category: slug,
    level: 'B2',
    title,
    items: [
      {
        type: 'gap_fill',
        prompt: 'She ___ (go) home early yesterday.',
        answers: ['went'],
        explanation: 'Past simple.',
      },
    ],
  });
  await call(request, 'POST', '/v1/exercises', teacherKey, {
    category: slug,
    level: 'B2',
    title: `Private ${title}`,
    shared: false,
    items: [{ type: 'gap_fill', prompt: 'x ___', answers: ['y'] }],
  });
  const student = await call(request, 'POST', '/v1/students', teacherKey, {
    email: `${slug}@example.com`,
    name: 'Nowy',
    level: 'B2',
    send_key: false,
  });
  const { key } = await call(request, 'POST', `/v1/students/${student.id}/keys`, teacherKey, { name: 'e2e' });
  await signIn(page, key);

  // Nothing assigned yet: the start page lists the library, at their level.
  await expect(page.getByText('Nothing assigned right now.')).toBeVisible();
  await expect(page.getByLabel('Level')).toHaveValue('B2');
  await page.getByPlaceholder('Search titles').fill(title);
  await expect(page.getByRole('link', { name: new RegExp(title) })).toHaveCount(1);
  await page.getByRole('link', { name: new RegExp(title) }).click();
  await page.getByPlaceholder('Your answer').fill('went');
  await page.getByRole('button', { name: 'Check my answers' }).click();
  await expect(page.getByRole('heading', { name: 'Perfect score!' })).toBeVisible();

  // It is now among their own exercises, done.
  await page.goto('/exercises?mine=1');
  await expect(page.getByRole('link', { name: new RegExp(title) })).toContainText('Done');
});

test('a student copies the agent prompt with their key, and resets the key', async ({ page, request }, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const student = await call(request, 'POST', '/v1/students', teacherKey, {
    email: `e2e-agent-${run}-${info.project.name}@example.com`,
    name: 'Ola',
    send_key: false,
  });
  const { key } = await call(request, 'POST', `/v1/students/${student.id}/keys`, teacherKey, { name: 'e2e' });
  await signIn(page, key);
  await page.goto('/profile');

  // The prompt holds a working key; no list of keys.
  const prompt = page.getByLabel('Prompt for your agent');
  await expect(prompt).toContainText('Authorization: Bearer ecm_u_');
  await expect(page.getByRole('heading', { name: 'API keys' })).toHaveCount(0);
  const agentKey = (await prompt.textContent())!.match(/ecm_u_[0-9a-f]+/)![0];
  expect((await call(request, 'GET', '/v1/students/me/context', agentKey)).student.id).toBe(student.id);
  await page.reload();
  await expect(prompt).toContainText(agentKey);

  // Resetting gives a new key; the old one (and the one this browser signed in with) stops working.
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Reset key' }).click();
  await expect(prompt).not.toContainText(agentKey);
  for (const old of [agentKey, key]) {
    const response = await request.fetch('/api/v1/me', { headers: { authorization: `Bearer ${old}` } });
    expect(response.status()).toBe(401);
  }
  await page.reload();
  await expect(prompt).toContainText('Authorization: Bearer ecm_u_');
});

test('a student puts a flashcard training together, does it and saves it', async ({ page, request }, info) => {
  test.skip(!teacherKey, 'set TEACHER_KEY');
  const tag = `${run}-${info.project.name}`;
  const topic = `Travel ${tag}`;
  const student = await call(request, 'POST', '/v1/students', teacherKey, {
    email: `cards-${tag}@example.com`,
    name: 'Ola',
    send_key: false,
  });
  const { key } = await call(request, 'POST', `/v1/students/${student.id}/keys`, teacherKey, {});

  // The teacher pastes a list of cards.
  await signIn(page, teacherKey);
  await openMenu(page);
  await page.getByRole('link', { name: 'Flashcards' }).first().click();
  await page.getByLabel('Topic', { exact: true }).fill(topic);
  await page.getByRole('combobox', { name: /^Level/ }).selectOption('B1');
  await page
    .getByRole('textbox', { name: /^Cards/ })
    .fill('ticket | bilet; mandat | I lost my ticket.\ndelay\topóźnienie\ngate | bramka\nluggage | bagaż');
  await page.getByRole('button', { name: 'Add 4 cards' }).click();
  await expect(page.getByText('4 added')).toBeVisible();
  await info.attach('teacher-cards', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();

  // The student types the English for two of them, one wrong: it comes back until it is right.
  await signIn(page, key);
  await page.getByRole('link', { name: 'Flashcards' }).click();
  await page.getByRole('checkbox', { name: topic }).check();
  await page.getByRole('radio', { name: 'New to me 4' }).check();
  await page.getByRole('radio', { name: 'Type the answer' }).check();
  await page.getByRole('radio', { name: 'Translation first' }).check();
  await page.getByLabel('How many cards at most').fill('2');
  await page.getByRole('button', { name: 'Save this training' }).click();
  await page.getByLabel('Training name').fill('Before my trip');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Before my trip')).toBeVisible();
  await info.attach('student-builder', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Start: 2 cards' }).click();
  const english: Record<string, string> = {
    'bilet; mandat': 'Ticket',
    opóźnienie: 'a delay',
    bramka: 'gate',
    bagaż: 'luggage',
  };
  await page.getByLabel('Your answer').fill('no idea');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText('Wrong')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  for (let i = 0; i < 2; i++) {
    const asked = await page.locator('.flashcard .word').innerText();
    await page.getByLabel('Your answer').fill(english[asked]!);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByText('Correct')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await expect(page.getByText('Known at the first try: 1 of 2.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to flashcards' }).click();

  // Progress shows in the choices. Then the same topic by choosing, and by turning cards over.
  await expect(page.getByRole('radio', { name: 'New to me 2' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Difficult for me 1' })).toBeVisible();
  await page.getByRole('radio', { name: 'Difficult for me 1' }).check();
  await page.getByRole('radio', { name: 'Choose the answer' }).check();
  await page.getByRole('radio', { name: 'English first' }).check();
  await page.getByRole('button', { name: 'Start: 1 card' }).click();
  await expect(page.locator('.flashcard-options .option')).toHaveCount(4);
  const asked = await page.locator('.flashcard .word').innerText();
  const answer = Object.keys(english).find((k) => english[k]!.toLowerCase().replace(/^a /, '') === asked)!;
  await page.getByRole('button', { name: answer, exact: true }).click();
  await expect(page.getByText('Correct')).toBeVisible();
  await info.attach('student-choose', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Back to flashcards' }).click();

  // The saved training is still there after a reload.
  await page.reload();
  await expect(page.getByText('Before my trip')).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByText('0 of 2 done')).toBeVisible();
});
