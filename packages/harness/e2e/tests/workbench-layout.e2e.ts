import { expect, test, type Locator } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  env,
  expectPermissionCard,
  newChat,
  pickPolicy,
  send,
  setDialog,
  waitForFile,
  workDir,
} from './support';

const box = async (l: Locator) => (await l.boundingBox())!;
test('canvas tabs, docked terminal, floating chat and navigation keep independent state', async ({
  page,
}, info) => {
  test.setTimeout(45000);
  const root = process.env.HARNESS_WORK;
  test.skip(!root, 'Requires a disposable runtime');
  const file = join(root!, 'Release plan.md');
  const original = [
    '# Release plan',
    '',
    '## Distribution',
    '',
    'The desktop build goes to pilot teams on Tuesday. We will publish the release notes after the pilot review.',
    '',
    '## Review checklist',
    '',
    '- [x] Check the migration guide',
    '- [ ] Verify keyboard navigation',
    '- [ ] Collect pilot feedback',
    '',
    '## Rollout',
    '',
    'Send the final notes to support and confirm the rollout date.',
  ].join('\n');
  await writeFile(file, original, { flag: 'wx' });
  await page.setViewportSize({ width: 1550, height: 940 });
  await page.goto('/#/chat');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });
  const divider = (name: string) => page.getByRole('separator', { name, exact: true });
  const layout = page.getByRole('combobox', { name: 'Workspace layout' });
  await layout.selectOption('editor');
  const workspace = page.getByRole('complementary', { name: 'Workspace' });
  await expect(workspace).toBeVisible();
  await workspace.getByRole('button', { name: 'Release plan.md', exact: true }).click();
  const outline = page.getByRole('navigation', { name: 'Outline' });
  const editor = page.locator('.monaco-editor:visible').first();
  const preview = page.getByRole('region', { name: 'Preview', exact: true });
  await expect(outline.getByRole('button', { name: 'Rollout' })).toBeVisible();
  await expect(preview.getByRole('heading', { name: 'Distribution' })).toBeVisible();
  await expect(editor).toBeVisible();
  await expect(tab('Sessions')).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('Release plan.md');
  expect((await box(outline)).x).toBeGreaterThan((await box(preview)).x);
  expect((await box(editor)).x).toBeGreaterThan((await box(workspace)).x);
  const navigation = button('Navigation');
  const settings = page.getByRole('link', { name: 'Settings', exact: true });
  await expect(settings).toBeVisible();
  const expanded = await box(workspace);
  await navigation.press('Space');
  await expect(settings).toBeHidden();
  await expect(navigation).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(async () => (await box(workspace)).height).toBeGreaterThan(expanded.height);
  await page.getByText('Loading dictionaries...', { exact: true }).waitFor({ state: 'hidden' });
  await page.mouse.click(100, 560);
  await page.screenshot({ path: info.outputPath('editor-workbench.png') });
  await tab('Sessions').click();
  await expect(page.getByText('Projects', { exact: true }).first()).toBeVisible();
  await expect(workspace).toBeHidden();
  await tab('Workspace').click();
  await expect(workspace).toBeVisible();
  const search = page.getByRole('banner').getByRole('button', { name: 'Search', exact: true });
  await search.click();
  const input = page.getByRole('textbox', { name: 'Find', exact: true });
  await expect(tab('Search')).toHaveAttribute('aria-selected', 'true');
  await expect(tab('Release plan.md')).toBeVisible();
  expect((await box(tab('Release plan.md'))).y).toBe((await box(tab('Search'))).y);
  await expect(outline).toBeHidden();
  await expect(editor).toBeHidden();
  await input.fill('pilot');
  await input.press('Enter');
  const results = page.getByRole('region', { name: 'Search results' });
  await expect(results.locator('mark').first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('workbench-search.png') });
  await results.getByRole('button').last().click();
  await expect(results).toBeHidden();
  await expect(editor).toBeVisible();
  await expect(outline).toBeVisible();
  await button('Diff').click();
  await expect(tab('Diff')).toHaveAttribute('aria-selected', 'true');
  await expect(editor).toBeHidden();
  await expect(outline).toBeHidden();
  await tab('Diff').press('ArrowLeft');
  await expect(input).toHaveValue('pilot');
  await expect(results).toBeVisible();
  await button('Chat').click();
  const chat = page.getByRole('region', { name: 'Chat', exact: true });
  const composer = chat.getByRole('textbox', { name: /Message the agent/ });
  await composer.fill('Which pilot teams still need the migration guide?');
  await button('Float chat').click();
  await expect(chat).toHaveAttribute('data-placement', 'floating');
  await expect(tab('Search')).toHaveAttribute('aria-selected', 'true');
  const placed = await box(chat);
  expect(Math.abs(placed.x + placed.width / 2 - 775)).toBeLessThan(3);
  expect(placed.y + placed.height).toBeGreaterThan(910);
  await page.screenshot({ path: info.outputPath('workbench-floating.png') });
  await button('Move chat').press('ArrowLeft');
  await expect.poll(async () => (await box(chat)).x).toBeLessThan(placed.x);
  const grip = await box(button('Move chat'));
  await page.mouse.move(grip.x + 10, grip.y + 10);
  await page.mouse.down();
  await page.mouse.move(1400, 130, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await box(chat)).x).toBeGreaterThan(placed.x);
  await button('Minimize chat').click();
  await expect(chat).toBeHidden();
  await expect(results).toBeVisible();
  await page.setViewportSize({ width: 650, height: 550 });
  await button('Chat').click();
  await expect(button('Dock chat')).toBeInViewport();
  await expect(button('Minimize chat')).toBeInViewport();
  const compactChat = await box(chat);
  expect(compactChat.x + compactChat.width).toBeLessThanOrEqual(650);
  expect(compactChat.y + compactChat.height).toBeLessThanOrEqual(550);
  await page.setViewportSize({ width: 1550, height: 940 });
  await expect(composer).toHaveValue('Which pilot teams still need the migration guide?');
  await button('Dock chat').click();
  await expect(chat).toHaveAttribute('data-placement', 'docked');
  await expect(composer).toHaveValue('Which pilot teams still need the migration guide?');
  await button('Chat').click();
  await tab('Release plan.md').click();
  await button('Terminal').click();
  const terminal = page.getByRole('region', { name: 'Terminal', exact: true });
  await expect(terminal).toBeVisible();
  expect((await box(terminal)).y).toBeGreaterThan((await box(editor)).y);
  expect((await box(terminal)).x).toBeGreaterThanOrEqual((await box(workspace)).width);
  const before = await box(terminal);
  await divider('Resize terminal').press('ArrowUp');
  await expect.poll(async () => (await box(terminal)).height).toBeGreaterThan(before.height);
  const resized = await box(terminal);
  const left = await box(workspace);
  await divider('Resize navigation').press('ArrowRight');
  await expect.poll(async () => (await box(workspace)).width).toBeGreaterThan(left.width);
  const right = await box(outline);
  await divider('Resize outline').press('ArrowLeft');
  await expect.poll(async () => (await box(outline)).width).toBeGreaterThan(right.width);
  await button('Maximize terminal').click();
  await expect(editor).toBeHidden();
  await expect(terminal).toBeVisible();
  await button('Restore layout').click();
  await expect(editor).toBeVisible();
  await expect.poll(async () => (await box(terminal)).height).toBeCloseTo(resized.height, 0);
  await button('Maximize editor').click();
  await expect(outline).toBeHidden();
  await expect(terminal).toBeHidden();
  await button('Restore layout').click();
  await expect(terminal).toBeVisible();
  await expect(outline).toBeVisible();
  await layout.selectOption('chat');
  await expect(page.getByRole('textbox', { name: /Message the agent/ })).toBeVisible();
  await layout.selectOption('editor');
  await expect(editor).toBeVisible();
  await page.setViewportSize({ width: 820, height: 610 });
  await expect(editor).toBeVisible();
  await page.setViewportSize({ width: 1550, height: 940 });
  await expect(outline).toBeVisible();
  await tab('Search').click();
  await expect(input).toHaveValue('pilot');
  await page.reload();
  await expect(workspace).toBeVisible();
  await expect.poll(async () => (await box(workspace)).width).toBeGreaterThan(left.width);
  await expect(navigation).toHaveAttribute('aria-expanded', 'false');
  await button('Release plan.md').click();
  await button('Terminal').click();
  await expect.poll(async () => (await box(terminal)).height).toBeCloseTo(resized.height, 0);
  await expect.poll(async () => (await box(outline)).width).toBeGreaterThan(right.width);
  await divider('Resize terminal').dblclick();
  await expect.poll(async () => (await box(terminal)).height).toBeCloseTo(before.height, 0);
  expect(await readFile(file, 'utf8')).toBe(original);
});

test('the active file selects its own outline and renderer', async ({ page }, info) => {
  test.setTimeout(45000);
  const root = process.env.HARNESS_WORK;
  test.skip(!root, 'Requires a disposable runtime');
  const files = {
    'Guide.mdx': '# Delivery guide\n\n## Launch',
    'Plan.yaml': 'review:\n  owner: Evan',
    'Rules.json': '{"review":{"date":"Friday"}}',
    'Review.ts': 'export const date = "Friday";',
    'Letter.txt': 'Dear team, the guide is ready for review.',
    'Attendance.csv': 'Meeting,Count\nWorkshop,12',
    'Mark.svg':
      '<svg width="90" height="90" xmlns="http://www.w3.org/2000/svg"><circle cx="45" cy="45" r="44" fill="green"/></svg>',
  };
  for (const [name, text] of Object.entries(files))
    await writeFile(join(root!, name), text, { flag: 'wx' });
  await page.setViewportSize({ width: 1550, height: 940 });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const outline = page.getByRole('navigation', { name: 'Outline' });
  const preview = page.getByRole('region', { name: 'Preview', exact: true });
  const editor = page.locator('.monaco-editor:visible').first();
  await button('Guide.mdx').click();
  await expect(preview.getByRole('heading', { name: 'Launch' })).toBeVisible();
  await expect(outline).toContainText('Delivery guide');
  await button('Plan.yaml').click();
  await expect(outline).toContainText('owner');
  await expect(button('Split')).toBeHidden();
  await button('Rules.json').click();
  await expect(outline).toContainText('date');
  await expect(preview).toBeHidden();
  for (const name of ['Review.ts', 'Letter.txt']) {
    await button(name).click();
    await expect(editor).toBeVisible();
    await expect(button('Outline')).toBeHidden();
    await expect(button('Split')).toBeHidden();
    await expect(outline).toBeHidden();
    await expect(preview).toBeHidden();
  }
  await button('Attendance.csv').click();
  await expect(editor).toBeVisible();
  await expect(preview).toContainText('Workshop');
  await expect(button('Outline')).toBeHidden();
  await page.screenshot({ path: info.outputPath('workbench-csv.png') });
  await button('Edit').click();
  await expect(preview).toBeHidden();
  await button('Mark.svg').click();
  await expect(preview.locator('img')).toBeVisible();
  await expect(editor).toBeVisible();
  await button('Guide.mdx').click();
  await expect(outline).toContainText('Delivery guide');
  await expect(preview.getByRole('heading', { name: 'Launch' })).toBeVisible();
});

test('session Diff keeps its selected file across Search and the source editor', async ({
  page,
}, info) => {
  test.setTimeout(50000);
  const original = JSON.parse(await readFile(env('HARNESS_DIALOG'), 'utf8'));
  const drafts = [
    { path: 'Decisions.md', content: '# Agreed decisions\n\nStart with the support team.' },
    { path: 'Timeline.md', content: '# Schedule\n\nPublish the results on Friday.' },
  ];
  try {
    await page.setViewportSize({ width: 1480, height: 910 });
    setDialog([
      { text: 'general' },
      {
        text: 'Writing the notes.',
        tool_calls: drafts.map(args => ({ name: 'local_fs.write_file', arguments: args })),
      },
      { text: 'Both documents are ready.' },
    ]);
    await newChat(page);
    await pickPolicy(page, 'ask_always');
    await send(page, 'Write decisions and the timeline into two files.');
    for (const draft of drafts) {
      await expectPermissionCard(page, 'local_fs.write_file: ' + draft.path);
      await page.getByRole('button', { name: 'Allow', exact: true }).click();
      expect(await waitForFile(join(workDir(), draft.path))).toBe(draft.content);
    }
    await expect(page.getByText('Both documents are ready.').first()).toBeVisible();
    await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
    const tool = (name: string) =>
      page.getByRole('banner').getByRole('button', { name, exact: true });
    await tool('Diff').click();
    const changes = page.getByRole('navigation', { name: 'Changed files' });
    await expect(changes).toContainText('Decisions.md');
    await changes.getByText('Timeline.md', { exact: true }).click();
    const text = page
      .getByText('Publish the results on Friday.', { exact: false })
      .locator('visible=true')
      .first();
    await expect(text).toBeVisible();
    await tool('Search').click();
    const diffTab = page.getByRole('tab', { name: 'Diff', exact: true });
    await diffTab.click();
    await expect(text).toBeVisible();
    await page.getByRole('button', { name: 'Open file', exact: true }).click();
    await expect(page.locator('.monaco-editor:visible').first()).toContainText('Schedule');
    await diffTab.click();
    await expect(text).toBeVisible();
    await page.screenshot({ path: info.outputPath('workbench-diff.png') });
  } finally {
    setDialog(original.turns);
  }
});
