import { expect, test, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

const firstLine = (page: Page) => page.locator('.monaco-editor:visible .view-line').first();

async function openWorkspace(page: Page, root: string) {
  await page.goto('/#/chat');
  // Other suites create additional projects and can change the default.
  const project = basename(root);
  await page.getByRole('button', { name: 'New session in ' + project, exact: true }).click();
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  await expect(
    page.getByRole('button', { name: 'Files in ' + project, exact: true }),
  ).toBeVisible();
}

async function append(page: Page, text: string) {
  await firstLine(page).click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(text);
  await expect(firstLine(page)).toContainText(text.trim());
}

test('unsaved text survives leaving the workbench and opening the same file in another chat', async ({
  page,
}, info) => {
  const root = process.env.HARNESS_WORK;
  test.skip(!root, 'Requires the disposable runtime');
  const name = 'Decision.md';
  const file = join(root!, name);
  await writeFile(file, '# Launch plan\n\nWe will decide on Friday.\n', { flag: 'wx' });
  await page.setViewportSize({ width: 1550, height: 910 });
  await openWorkspace(page, root!);
  const open = () => page.getByRole('button', { name, exact: true }).click();
  await open();
  await append(page, ' DRAFT');
  for (const label of ['Settings', 'Backends', 'Inbox']) {
    await page.getByRole('link', { name: label, exact: true }).click();
    await expect(firstLine(page)).toBeHidden();
    await page.goBack();
    await expect(
      page.getByRole('button', { name: 'Files in ' + basename(root!), exact: true }),
    ).toBeVisible();
    await expect(firstLine(page)).toContainText('DRAFT');
    await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
    expect(await readFile(file, 'utf8')).not.toContain('DRAFT');
  }
  await page.screenshot({ path: info.outputPath('draft-after-return.png') });
  await page.getByRole('tab', { name: 'Sessions', exact: true }).click();
  await page
    .getByRole('link', { name: /Show me what a seeded/ })
    .first()
    .click();
  await expect(page).toHaveURL(/#\/chat\/.+/);
  await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
  await open();
  await expect(firstLine(page)).toContainText('DRAFT');
  await firstLine(page).click();
  await page.keyboard.press('Control+s');
  await expect.poll(() => readFile(file, 'utf8')).toContain('DRAFT');
});

test('workflow draft survives switching sections and leaving Subscribe', async ({ page }, info) => {
  await page.goto('/#/subscribe');
  const tab = (name: string) => page.getByRole('tab', { name, exact: true }).click();
  await tab('Workflows');
  const input = page.getByPlaceholder('my-workflow');
  await input.fill('publish-draft');
  await append(page, ' // unfinished');
  for (const section of ['Schedules', 'Waiting', 'Subscriptions', 'Event log']) {
    await tab(section);
    await tab('Workflows');
    await expect(input).toHaveValue('publish-draft');
    await expect(firstLine(page)).toContainText('unfinished');
  }
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(input).toBeHidden();
  await page.goBack();
  await tab('Workflows');
  await expect(input).toHaveValue('publish-draft');
  await expect(firstLine(page)).toContainText('unfinished');
  await page.screenshot({ path: info.outputPath('workflow-return.png') });
  const discard = page.getByRole('button', { name: 'Discard changes', exact: true });
  page.once('dialog', dialog => dialog.dismiss());
  await discard.click();
  await expect(input).toHaveValue('publish-draft');
  page.once('dialog', dialog => dialog.accept());
  await discard.click();
  await expect(input).toHaveValue('');
});

test('find nested documents, distinguish matching tabs and switch to commands', async ({
  page,
}, info) => {
  const root = process.env.HARNESS_WORK;
  test.skip(!root, 'Requires the disposable runtime');
  for (const month of ['April', 'June']) {
    await mkdir(join(root!, month), { recursive: true });
    await writeFile(join(root!, month, 'Update.md'), '# ' + month + ' update\n');
  }
  await page.setViewportSize({ width: 1490, height: 900 });
  await openWorkspace(page, root!);
  const panel = page.getByRole('dialog', { name: 'Command palette' });
  const query = panel.getByRole('combobox');
  const result = (text: string) => panel.getByRole('option').filter({ hasText: text });
  await page.keyboard.press('Control+k');
  await query.fill('Update.md');
  await expect(result('April/Update.md')).toBeVisible();
  await expect(result('June/Update.md')).toBeVisible();
  await page.screenshot({ path: info.outputPath('file-picker.png') });
  await result('April/Update.md').click();
  await expect(firstLine(page)).toContainText('April update');
  await firstLine(page).click();
  await page.keyboard.press('Control+k');
  await query.fill('June/Update.md');
  await expect(panel.getByRole('option').first()).toContainText('June/Update.md');
  await query.press('Enter');
  await expect(firstLine(page)).toContainText('June update');
  await expect(page.getByRole('tab', { name: /Update\.md — April/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Update\.md — June/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('matching-tabs.png') });
  await page.getByRole('button', { name: 'Close Update.md — June' }).click();
  await expect(firstLine(page)).toContainText('April update');
  await firstLine(page).click();
  await page.keyboard.press('Control+k');
  await query.fill('>Terminal');
  await expect(result('Terminal')).toBeVisible();
  await query.press('Escape');
  await expect(panel).toBeHidden();
  // Monaco may use EditContext or a textarea. Prove typing still goes to the document.
  await page.keyboard.press('End');
  await page.keyboard.type(' resumed');
  await expect(firstLine(page)).toContainText('April update resumed');
});

test('Find selects text and survives a round trip, removing text requires review', async ({
  page,
}, info) => {
  const root = process.env.HARNESS_WORK;
  test.skip(!root, 'Requires the disposable runtime');
  const file = join(root!, 'Feedback.md');
  const original = '# Launch notes\n\nÜber 🌿 Customer feedback informs the decision.\n';
  await writeFile(file, original, { flag: 'wx' });
  await page.setViewportSize({ width: 1490, height: 900 });
  await openWorkspace(page, root!);
  const search = page.getByRole('banner').getByRole('button', { name: 'Search', exact: true });
  await search.click();
  const input = page.getByRole('textbox', { name: 'Find', exact: true });
  await input.fill('Customer feedback');
  const result = page.getByRole('region', { name: 'Search results' }).getByRole('button');
  await input.press('Enter');
  await expect(result).toHaveCount(1);
  await expect(result.locator('mark')).toHaveText('Customer feedback');
  await expect(page.getByRole('region', { name: 'Search results' })).toContainText(
    '1 match in 1 file',
  );
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Replace with' })).toBeHidden();
  await page.screenshot({ path: info.outputPath('find-results.png') });
  await result.click();
  await expect(firstLine(page)).toContainText('Launch notes');
  await expect(page.locator('.monaco-editor.focused')).toBeVisible();
  await page.keyboard.insertText('Research');
  await expect(page.locator('.monaco-editor .view-line').nth(2)).toContainText(
    'Über 🌿 Research informs the decision.',
  );
  await search.click();
  await expect(input).toHaveValue('Customer feedback');
  await expect(result).toBeVisible();
  await page.getByRole('button', { name: 'Show Replace' }).click();
  const preview = page.getByRole('button', { name: 'Preview', exact: true });
  await preview.click();
  const check = page.getByRole('checkbox', { name: 'Replace in Feedback.md' });
  await expect(check).toBeDisabled();
  expect(await readFile(file, 'utf8')).toBe(original);
  await search.click();
  await firstLine(page).click();
  await page.keyboard.press('Control+z');
  await expect(page.locator('.monaco-editor .view-line').nth(2)).toContainText('Customer feedback');
  await search.click();
  await expect(check).toBeEnabled();
  await expect(check).not.toBeChecked();
  await check.click();
  const remove = page.getByRole('button', { name: 'Remove 1 match' });
  page.once('dialog', dialog => dialog.dismiss());
  await remove.click();
  expect(await readFile(file, 'utf8')).toBe(original);
  page.once('dialog', dialog => dialog.accept());
  await remove.click();
  await expect.poll(() => readFile(file, 'utf8')).toBe(original.replace('Customer feedback', ''));
});
