import { expect, test } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.stack ?? error.message)).toEqual([]);
});

test('writes in the primary editor, corrects local spelling, and remembers writing preferences', async ({
  page,
}, info) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const name = 'Workshop-' + Date.now() + '.md';
  const file = join(root!, name);
  await writeFile(
    file,
    '# Workshop meetign\nDie Besprechung beginnt am Montag.\nLa réunion commence lundi.\nVeridianox is the working title.\n\nWe will share the agenda on Friday.\n\n```\ncodde\n```\n',
    { flag: 'wx' },
  );
  await page.goto('/#/chat');
  const layout = page.getByRole('combobox', { name: 'Workspace layout' });
  await expect(layout).toHaveValue('chat', { timeout: 20000 });
  await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit source', exact: true })).toBeVisible();
  await layout.selectOption('editor');
  const editor = page.locator('.monaco-editor:visible').last();
  const lines = editor.locator('.view-line');
  const first = lines.first();
  await expect(first).toContainText('meetign');
  const composer = page.getByRole('textbox', { name: /Message the agent/ });
  await expect(composer).toBeHidden();
  const assistant = page.getByRole('button', { name: 'Chat', exact: true });
  await expect(assistant).toHaveAttribute('title', 'Show chat');
  await assistant.click();
  await expect(assistant).toHaveAttribute('title', 'Hide chat');
  await expect(composer).toBeVisible();
  expect((await editor.boundingBox())!.width).toBeGreaterThan(
    (await composer.boundingBox())!.width,
  );
  await assistant.click();
  const marker = editor.locator('.squiggly-info');
  await expect(marker.first()).toBeVisible({ timeout: 25_000 });
  const fix = async (line: number, title: string) => {
    await lines.nth(line).click();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Control+Period');
    await page.getByText(title, { exact: true }).last().click({ timeout: 20_000 });
  };
  const misspelling = await marker.first().boundingBox();
  await page.mouse.click(
    misspelling!.x + misspelling!.width / 2,
    misspelling!.y + misspelling!.height / 2,
    { button: 'right' },
  );
  await expect(page.getByRole('menuitem', { name: 'Replace with “meeting”' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('spelling-menu.png') });
  await page.getByRole('menuitem', { name: 'Replace with “meeting”' }).click();
  await expect(first).toHaveText('# Workshop meeting');
  await first.click();
  await page.keyboard.press('Control+z');
  await expect(first).toHaveText('# Workshop meetign');
  await page.keyboard.press('Control+y');
  await expect(first).toHaveText('# Workshop meeting');
  await layout.selectOption('chat');
  await page.setViewportSize({ width: 1000, height: 850 });
  await layout.selectOption('editor');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await expect(first).toHaveText('# Workshop meeting');
  await first.click();
  await page.keyboard.press('Control+z');
  await expect(first).toHaveText('# Workshop meetign');
  await page.keyboard.press('Control+y');
  await expect(first).toHaveText('# Workshop meeting');
  await page.keyboard.press('Control+s');
  await expect.poll(() => readFile(file, 'utf8')).toContain('meeting\n');
  const spelling = page.getByRole('button', { name: 'Spelling', exact: true });
  await spelling.click();
  const dialog = page.getByRole('dialog', { name: 'Spelling' });
  await dialog.getByLabel('German', { exact: true }).check();
  await dialog.getByLabel('French', { exact: true }).check();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(marker).toHaveCount(1, { timeout: 30_000 });
  await fix(3, 'Add “Veridianox” to personal dictionary');
  await expect(marker).toHaveCount(0, { timeout: 30_000 });
  await page.screenshot({ path: info.outputPath('editor-first.png') });
  await page.goto('/#/settings');
  await expect(page.getByLabel('Personal dictionary', { exact: true })).toHaveValue('Veridianox');
  await expect(page.getByLabel('German', { exact: true })).toBeChecked();
  await expect(page.getByLabel('French', { exact: true })).toBeChecked();
  await page.getByLabel('Personal dictionary', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save words' }).click();
  await page.getByLabel('Check spelling while I write').uncheck();
  await page.screenshot({ path: info.outputPath('writing-settings.png') });
  await page.reload();
  await expect(page.getByLabel('Check spelling while I write')).not.toBeChecked();
  await expect(layout).toHaveValue('editor');
  await page.goto('/#/chat');
  await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
  await expect(first).toHaveText('# Workshop meeting');
  await expect(marker).toHaveCount(0);
  await page.setViewportSize({ width: 700, height: 850 });
  await expect(first).toBeVisible();
  await expect(composer).toBeHidden();
  await layout.selectOption('chat');
  await expect(composer).toBeVisible();
});

test('opens a selected passage as a chat draft on a narrow screen', async ({ page }, info) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  const name = 'Decision-' + Date.now() + '.md';
  const passage = 'We agreed to share the minutes on Friday.';
  await writeFile(join(root!, name), passage, { flag: 'wx' });
  await page.setViewportSize({ width: 412, height: 900 });
  await page.goto('/#/chat');
  const layout = page.getByRole('combobox', { name: 'Workspace layout' });
  await layout.selectOption('editor');
  await page.getByRole('button', { name, exact: true }).click();
  const line = page.locator('.monaco-editor:visible .view-line').first();
  await line.click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('Control+Shift+End');
  await page.keyboard.press('F1');
  await page.keyboard.type('Ask about selection');
  await page.keyboard.press('Enter');
  const draft = page.getByRole('textbox', { name: /Message the agent/ });
  await expect(draft).toBeVisible();
  await expect
    .poll(() => draft.evaluate(el => el.scrollHeight - el.clientHeight))
    .toBeLessThanOrEqual(1);
  const quote = await draft.inputValue();
  expect(quote).toContain(name);
  expect(quote).toContain('> ' + passage);
  await expect(draft).toBeFocused();
  await expect(layout).toHaveValue('editor');
  await page.screenshot({ path: info.outputPath('selection-draft.png') });
  await page.getByRole('button', { name: 'Files', exact: true }).click();
  await expect(line).toContainText('We agreed');
});

test('saves rapid mid-document typing in order and keeps the following paragraph', async ({
  page,
}) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  test.setTimeout(60_000);
  const name = 'Agenda-' + Date.now() + '.txt';
  const file = join(root!, name);
  const before = 'At the planning meeting we agreed to ';
  const after = '\n\nWe will share the minutes on Friday.\n';
  const passage = 'prepare a short brief together and share it with everyone. ';
  await writeFile(file, before + after, { flag: 'wx' });
  await page.goto('/#/chat');
  await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
  const line = page.locator('.monaco-editor:visible .view-line').first();
  await line.click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('End');
  for (let i = 1; i <= 4; i++) {
    await page.keyboard.type(passage);
    await page.keyboard.press('Control+s');
    await expect.poll(() => readFile(file, 'utf8')).toBe(before + passage.repeat(i) + after);
  }
});

test('navigates the live Markdown outline and preserves YAML, undo, BOM and CRLF across views', async ({
  page,
}) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  test.setTimeout(90000);
  const name = 'Field-notes-' + Date.now() + '.md';
  const file = join(root!, name);
  const original = [
    '\uFEFF---',
    'title: Interview notes',
    'excerpt: >-',
    '  A short',
    '  introduction.',
    'review:',
    '  date: 2026-03-05',
    'tags: [design, research]',
    '---',
    '',
    '## Method',
    '',
    '~~~yaml',
    '# Example',
    '~~~',
    '',
    '### First visit',
    '',
    'A short visit.',
    '',
    '## Follow-up',
  ].join('\r\n');
  await writeFile(file, original, { flag: 'wx' });
  await page.setViewportSize({ width: 1540, height: 940 });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button(name).click();
  const preview = page.getByRole('region', { name: 'Preview', exact: true });
  const content = page.locator('.writing-page .view-line').first();
  await expect(content).toBeVisible();
  await expect(preview.getByRole('heading', { name: 'Interview notes' })).toBeVisible();
  await expect(preview).toContainText('A short introduction.');
  await expect(preview.locator('details pre')).toBeHidden();
  await preview.locator('summary').click();
  await expect(preview.locator('details pre')).toContainText('date: 2026-03-05');
  await preview.locator('summary').click();
  const handle = page.getByLabel('Resize preview');
  const width = (await preview.boundingBox())!.width;
  await handle.press('ArrowLeft');
  await expect.poll(async () => (await preview.boundingBox())!.width).toBeGreaterThan(width);
  await handle.dblclick();
  await expect.poll(async () => (await preview.boundingBox())!.width).toBe(width);
  const outline = page.getByRole('navigation', { name: 'Outline' });
  await content.click();
  await expect(outline).toBeVisible();
  await page.keyboard.press('Alt+o');
  await expect(outline).toBeHidden();
  await page.keyboard.press('Alt+o');
  await expect(outline.locator('[data-section]')).toHaveText([
    'Interview notes',
    'Method',
    'First visit',
    'Follow-up',
  ]);
  await expect(preview.locator('[data-line="17"]')).toHaveText('First visit');
  await outline.getByRole('button', { name: 'Collapse section Method' }).click();
  await expect(outline.locator('[data-section]')).toHaveCount(3);
  const search = outline.getByRole('searchbox');
  await search.fill('follow');
  await search.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('End');
  await page.keyboard.insertText(' tomorrow');
  await expect(preview.getByRole('heading', { name: 'Follow-up tomorrow' })).toBeVisible();
  await expect(outline.locator('[aria-current]')).toHaveText('Follow-up tomorrow');
  expect(await readFile(file, 'utf8')).toBe(original);
  await page.keyboard.press('Control+s');
  await expect.poll(() => readFile(file, 'utf8')).toBe(original + ' tomorrow');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(content).toBeHidden();
  await page.getByRole('tab', { name, exact: true }).click();
  await expect(content).toBeVisible();
  await button('Preview').click();
  await expect(content).toBeHidden();
  await button('Edit').click();
  await expect(preview).toBeHidden();
  await content.click();
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+s');
  await expect.poll(() => readFile(file, 'utf8')).toBe(original);
  await page.keyboard.press('Alt+p');
  await expect(preview.getByRole('heading', { name: 'Follow-up', exact: true })).toBeVisible();
  await button('Outline').click();
  await page.setViewportSize({ width: 412, height: 850 });
  await expect(button('Split')).toBeHidden();
  await expect(content).toBeVisible();
  await button('Outline').click();
  await outline.getByRole('button', { name: 'First visit', exact: true }).click();
  await expect(outline).toBeHidden();
  await page.keyboard.press('Alt+p');
  await expect(preview).toBeVisible();
  await page.keyboard.press('Alt+p');
  await expect(content).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(412);
});

test('opens linked workspace files and jumps to a nested key on a single JSON line', async ({
  page,
}) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  test.setTimeout(60000);
  const stamp = Date.now();
  const note = 'Outline-' + stamp + '.md';
  const map = 'Map-' + stamp + '.json';
  const plan = 'Plan-' + stamp + '.yaml';
  const original = '{"author":{"name":"Mara"},"status":"draft"}';
  await writeFile(
    join(root!, note),
    '# Project\n\n[Details](' + map + ')\n\nA note.[^1]\n\n[^1]: Supporting information.',
    { flag: 'wx' },
  );
  await writeFile(join(root!, map), original, { flag: 'wx' });
  await writeFile(join(root!, plan), 'review:\n  status: pending\n  owner: Mara\n', { flag: 'wx' });
  await page.setViewportSize({ width: 1540, height: 940 });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button(note).click();
  const reader = page.getByRole('region', { name: 'Preview', exact: true });
  const url = page.url();
  await reader.locator('[data-footnote-ref]').click();
  expect(page.url()).toBe(url);
  await reader.getByRole('link', { name: 'Details', exact: true }).click();
  await expect(reader).toBeHidden();
  const outline = page.getByRole('navigation', { name: 'Outline' });
  await expect(outline.locator('[data-section]')).toHaveText(['author', 'name', 'status']);
  await outline.getByRole('button', { name: 'status', exact: true }).click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.insertText('review_');
  await page.keyboard.press('Control+s');
  await expect
    .poll(() => readFile(join(root!, map), 'utf8'))
    .toBe(original.replace('status', 'review_status'));
  await button('Outline').click();
  await button(plan).click();
  await button('Outline').click();
  await expect(outline.locator('[data-section]')).toHaveText(['review', 'status', 'owner']);
  await outline.getByRole('button', { name: 'owner', exact: true }).click();
  await expect(outline.locator('[aria-current]')).toHaveText('owner');
  await outline.getByRole('searchbox').press('Escape');
  await expect(outline).toBeHidden();
});

test('previews mixed publishing syntax and follows fragments without leaving the editor', async ({
  page,
}, info) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  const name = 'Publishing guide.mdx';
  const file = join(root!, name);
  const original = [
    '---',
    'title: Publishing guide',
    'description: A short checklist for the editorial team.',
    'published: false',
    '---',
    '',
    '## Before publishing',
    '',
    '> [!NOTE]',
    '> Every release needs a second reader.',
    '',
    '- [x] Confirm the author and date',
    '- [ ] Review the final draft',
    '',
    ':::tip[Keep the original]',
    'Save a **copy** before making changes.',
    ':::',
    '',
    '## Revision history {#history}',
    '',
    'The newsletter goes out on {-Monday-} {+Friday+}.',
    '',
    '~~~js title="schedule.js"',
    'const day = "Friday";',
    '~~~',
    '',
    '[[_TOC_]]',
    '',
    '{% details Previous editions %}',
    '',
    '### Rückblick',
    '',
    'Our last issue reached 850 readers.',
    '',
    '{% enddetails %}',
    '',
    '{% embed https://example.org/article %}',
    '',
    '<img src="https://example.org/beacon" onerror="alert(1)">',
    '',
    '[Malformed](#bad%ZZ)',
    '',
  ].join('\n');
  await writeFile(file, original, { flag: 'wx' });
  const external: string[] = [];
  await page.route('https://example.org/**', route => {
    external.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 1680, height: 1000 });
  await page.goto('/#/chat');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  await button(name).click();
  const preview = page.getByRole('region', { name: 'Preview', exact: true });
  await expect(preview.getByRole('heading', { name: 'Publishing guide' })).toBeVisible();
  await expect(preview.locator('aside')).toHaveCount(2);
  await expect(preview.locator('input:checked')).toHaveCount(1);
  await expect(preview.locator('ins')).toHaveText('Friday');
  await expect(preview.locator('del')).toHaveText('Monday');
  await expect(preview.locator('pre[data-title]')).toHaveAttribute('data-title', 'schedule.js');
  const outline = page.getByRole('navigation', { name: 'Outline', exact: true });
  await expect(outline.locator('[data-section]')).toHaveText([
    'Publishing guide',
    'Before publishing',
    'Revision history',
    'Rückblick',
  ]);
  await page.getByText('Loading dictionaries...', { exact: true }).waitFor({ state: 'hidden' });
  await page.screenshot({ path: info.outputPath('publishing.png') });
  await button('Preview').click();
  const current = page.url();
  const target = preview.getByRole('heading', { name: 'Rückblick' });
  await expect(target).toBeHidden();
  await preview.getByRole('link', { name: 'Rückblick' }).click();
  await expect(target).toBeInViewport();
  await expect(preview.getByRole('link', { name: 'https://example.org/article' })).toHaveAttribute(
    'rel',
    'noreferrer',
  );
  await preview.getByRole('link', { name: 'Malformed' }).click();
  await preview.getByRole('link', { name: 'Revision history' }).click();
  await expect(preview.locator('[data-anchor="history"]')).toBeInViewport();
  expect(page.url()).toBe(current);
  expect(external).toEqual([]);
  expect(await readFile(file, 'utf8')).toBe(original);
});

test('keeps unsaved code and undo through workspace tools and layout changes', async ({
  page,
}, info) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  const name = 'schedule.ts';
  const file = join(root!, name);
  const original = 'export const day = "Friday";\n';
  await writeFile(file, original, { flag: 'wx' });
  await page.setViewportSize({ width: 1540, height: 940 });
  await page.goto('/#/chat');
  const layout = page.getByRole('combobox', { name: 'Workspace layout' });
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first();
  await layout.selectOption('chat');
  await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
  await button(name).click();
  const editor = page.locator('.monaco-editor:visible').last();
  const line = editor.locator('.view-line').first();
  await expect(line).toContainText('Friday');
  await expect(editor.locator('.line-numbers').first()).toBeVisible();
  await expect(page.locator('.writing-page:visible')).toHaveCount(0);
  await line.click();
  await page.keyboard.press('End');
  // A cursor move gives Monaco two explicit undo groups across the layout switches.
  await page.keyboard.insertText(' //');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.insertText(' reviewed');
  await layout.selectOption('editor');
  for (const tool of ['Search', 'Terminal', 'Diff']) {
    await button(tool).click();
    if (tool === 'Terminal') {
      await expect(line).toBeVisible();
      await expect(page.getByRole('region', { name: 'Terminal', exact: true })).toBeVisible();
      await button('Terminal').click();
    } else {
      await expect(line).toBeHidden();
      await expect(page.getByRole('tab', { name: tool, exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await page.getByRole('tab', { name: name + ' Unsaved changes', exact: true }).click();
    }
    await expect(line).toContainText('reviewed');
  }
  await layout.selectOption('chat');
  await expect(page.getByRole('textbox', { name: /Message the agent/ })).toBeVisible();
  await expect(line).toContainText('reviewed');
  await page.screenshot({ path: info.outputPath('coding.png') });
  await line.click();
  await page.keyboard.press('Control+z');
  await expect(line).toHaveText(original.trimEnd() + ' //');
  await page.keyboard.press('Control+z');
  await expect(line).toHaveText(original.trimEnd());
  await page.keyboard.press('Control+s');
  await expect.poll(() => readFile(file, 'utf8')).toBe(original);
});

test('updates a long guide in Split without writing to disk', async ({ page }, info) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  const name = 'Research handbook.md';
  const file = join(root!, name);
  const paragraphs = Array.from({ length: 200 }, (_, i) =>
    [
      '## Interview ' + (i + 1),
      'The team interviewed five authors about **planning a publication** and organizing supporting material. Each writer kept a separate list of sources beside their working draft.',
      '> [!NOTE]\n> Review the transcript and remove personal information before circulating it for comment.',
      '- [x] Capture the findings\n- [ ] Share the summary with the editorial team',
    ].join('\n\n'),
  );
  const original = '# Field guide\n\n' + paragraphs.join('\n\n');
  await writeFile(file, original, { flag: 'wx' });
  await page.setViewportSize({ width: 1540, height: 940 });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  const item = page.getByRole('button', { name, exact: true });
  await expect(item).toBeVisible();
  const preview = page.getByRole('region', { name: 'Preview', exact: true });
  const start = Date.now();
  await item.click();
  const first = page.locator('.writing-page .view-line').first();
  await expect(first).toContainText('Field guide', { timeout: 15000 });
  const editorMs = Date.now() - start;
  await preview
    .locator('[data-anchor="interview-200"]')
    .waitFor({ state: 'attached', timeout: 15000 });
  const previewMs = Date.now() - start;
  await first.click();
  await page.keyboard.press('End');
  const edit = Date.now();
  await page.keyboard.insertText(' revised');
  await preview.locator('[data-anchor="field-guide-revised"]').waitFor({ state: 'attached' });
  const editMs = Date.now() - edit;
  await writeFile(
    info.outputPath('guide-timing.json'),
    JSON.stringify({ bytes: Buffer.byteLength(original), editorMs, previewMs, editMs }),
  );
  expect(await readFile(file, 'utf8')).toBe(original);
});

test('keeps unsaved preview and undo when a draft becomes a chat', async ({ page }) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  const name = 'Editorial calendar.md';
  const file = join(root!, name);
  await writeFile(file, '# Calendar', { flag: 'wx' });
  await page.setViewportSize({ width: 1720, height: 940 });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  await page.getByRole('button', { name, exact: true }).click();
  const line = page.locator('.writing-page:visible .view-line').first();
  await line.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('s');
  const article = page.locator('article[data-markdown-preview]:visible');
  await expect(article).toContainText('Calendars');
  await page.getByRole('button', { name: 'Chat', exact: true }).click();
  const input = page.getByRole('textbox', { name: /Message the agent/ });
  await input.fill('Can you review this draft?');
  await input.press('Enter');
  await expect(page).toHaveURL(/#\/chat\/[^/]+/);
  await expect(article).toContainText('Calendars');
  await expect(article).toHaveAttribute('aria-busy', 'false');
  await line.click();
  await page.keyboard.press('Control+z');
  await expect(article.locator('h1')).toHaveText('Calendar');
  expect(await readFile(file, 'utf8')).toBe('# Calendar');
});

test('keeps projects and workspace controls aligned across layout switches', async ({
  page,
}, info) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  const file = 'Release notes.mdx';
  await writeFile(join(root!, file), '# Release notes\n\nA draft for Friday.', { flag: 'wx' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/chat');
  const layout = page.getByRole('combobox', { name: 'Workspace layout' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const workspace = page.getByRole('complementary', { name: 'Workspace' });
  const projects = page.getByText('Projects', { exact: true }).first();
  const toggle = button('Toggle sidebar');
  const controls = ['New file', 'New folder', 'Refresh', 'More workspace actions'];
  const header = workspace.getByText('Workspace', { exact: true });
  await expect(projects).toBeVisible();
  await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
  await expect(projects).toBeHidden();
  await expect(header).toBeVisible();
  const docked = await workspace.boundingBox();
  const initial = await Promise.all(controls.map(name => button(name).boundingBox()));
  const rootToggle = workspace.getByRole('button', { name: /^Files in .+/ });
  const projectRow = await rootToggle.boundingBox();
  for (const box of initial.slice(0, 3)) {
    expect(
      Math.abs(box!.y + box!.height / 2 - (projectRow!.y + projectRow!.height / 2)),
    ).toBeLessThan(2);
  }
  const title = await header.boundingBox();
  expect(
    Math.abs(initial[3]!.y + initial[3]!.height / 2 - (title!.y + title!.height / 2)),
  ).toBeLessThan(2);
  await rootToggle.press('ArrowLeft');
  await expect(workspace.getByRole('tree')).toBeHidden();
  await rootToggle.press('ArrowRight');
  await expect(workspace.getByRole('tree')).toBeVisible();

  await layout.selectOption('editor');
  await expect(projects).toBeHidden();
  await expect(header).toBeVisible();
  expect(await workspace.boundingBox()).toEqual(docked);
  expect(await Promise.all(controls.map(name => button(name).boundingBox()))).toEqual(initial);
  await workspace.getByRole('button', { name: file, exact: true }).click();
  await expect(page.locator('article[data-markdown-preview]')).toContainText('A draft for Friday.');
  await button('Chat').click();
  await expect(page.locator('article[data-markdown-preview]')).toBeVisible();
  await button('Chat').click();
  const menu = button('More workspace actions');
  await menu.press('ArrowDown');
  const filter = page.getByRole('menuitemcheckbox', { name: 'Filter files' });
  await expect(filter).toBeFocused();
  await filter.press('Enter');
  await expect(page.getByLabel('Filter type')).toBeVisible();
  await expect(menu).toBeFocused();
  await menu.click();
  await expect(filter).toHaveAttribute('aria-checked', 'true');
  await filter.click();
  await expect(page.getByLabel('Filter type')).toBeHidden();
  await menu.click();
  await page.getByRole('menuitemcheckbox', { name: 'Agent view' }).click();
  await expect(workspace.getByText('Read', { exact: true })).toBeVisible();
  await menu.click();
  await page.getByRole('menuitemcheckbox', { name: 'Agent view' }).click();
  await expect(workspace.getByText('Read', { exact: true })).toBeHidden();
  await button('Refresh').click();
  const row = workspace.getByRole('button', { name: file, exact: true });
  await expect(row).toBeVisible();
  await row.click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
  await page.mouse.click(900, 600);
  await page.mouse.move(900, 600);
  await page.screenshot({ path: info.outputPath('workspace.png') });

  await toggle.click();
  await layout.selectOption('chat');
  await expect(projects).toBeHidden();
  await layout.selectOption('editor');
  await page.reload();
  await expect(toggle).toBeVisible();
  await expect(header).toBeHidden();
  await expect(projects).toBeHidden();
  await toggle.click();
  await expect(header).toBeVisible();
  await page.getByRole('tab', { name: 'Sessions', exact: true }).click();
  await expect(projects).toBeVisible();
  await page.setViewportSize({ width: 930, height: 780 });
  await expect(workspace).toBeHidden();
  await expect(button(file)).toBeVisible();
  await expect(button('New file')).toHaveCount(1);
});

test('creates a folder and manages a nested file from the workspace menus', async ({ page }) => {
  const root = process.env.CONTENOX_WRITING_E2E_WORKSPACE;
  test.skip(!root, 'Provide a disposable runtime workspace.');
  const folder = 'Drafts-' + Date.now();
  const workspace = page.getByRole('complementary', { name: 'Workspace' });
  const row = (name: string) => workspace.getByRole('button', { name, exact: true });
  const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
  const dialog = page.getByRole('dialog');
  async function submitPath(value: string, action: string) {
    await dialog.getByRole('textbox').fill(value);
    await dialog.getByRole('button', { name: action, exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  await row('New folder').click();
  await submitPath(folder, 'Create');
  await row(folder).click({ button: 'right' });
  await item('New file').click();
  await submitPath('Draft.md', 'Create');
  await expect(row('Draft.md')).toBeVisible();
  expect(await readFile(join(root!, folder, 'Draft.md'), 'utf8')).toBe('');

  await row('Draft.md').hover();
  const actions = row('Actions for Draft.md');
  await expect
    .poll(() => actions.evaluate(button => button.checkVisibility({ checkOpacity: true })))
    .toBe(true);
  await actions.press('ArrowDown');
  await expect(item('Open file')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(item('Rename')).toBeFocused();
  await page.keyboard.press('Enter');
  await submitPath(folder + '/Revised.md', 'Rename');
  await expect(row('Draft.md')).toHaveCount(0);
  await expect(row('Revised.md')).toBeVisible();
  expect(await readFile(join(root!, folder, 'Revised.md'), 'utf8')).toBe('');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await row('Revised.md').click({ button: 'right' });
  await item('Delete').click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(row('Revised.md')).toBeVisible();
  await expect(page.getByRole('menu')).toHaveCount(0);
});
