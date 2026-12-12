import { expect, test } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const workspace = process.env.CONTENOX_EDITOR_E2E_WORKSPACE;
const cloud = process.env.CONTENOX_EDITOR_E2E_CLOUD_MODEL;
test.describe.configure({ mode: 'default' });
for (const source of ['connected', 'local'] as const) {
  test('real inline autocomplete with ' + source + ' model', async ({ page }, info) => {
    test.skip(
      !workspace || (source === 'connected' && !cloud),
      'Set a disposable workspace and connected cloud model to exercise live inference.',
    );
    test.setTimeout(12 * 60_000);
    page.setDefaultTimeout(30_000);
    const filename =
      'editor-proof-' + source + '-' + Date.now() + (source === 'local' ? '.txt' : '.md');
    const sourceFile = 'editor-proof-' + Date.now() + '.js';
    const codePrefix = 'function double(value) {\n  return ';
    const codeSuffix = '\n}\n';
    if (source === 'connected')
      await writeFile(join(workspace!, sourceFile), codePrefix + codeSuffix, { flag: 'wx' });
    const before = 'At the planning meeting we agreed to ';
    const after = '\n\nWe will share the minutes on Friday.\n';
    const disk = join(workspace!, filename);
    await writeFile(disk, before + after, { flag: 'wx' });
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.stack ?? error.message));
    const calls: { prefix: string; suffix: string; language: string }[] = [];
    page.on('request', req => {
      if (req.method() === 'POST' && req.url().endsWith('/api/editor/autocomplete'))
        calls.push(req.postDataJSON());
    });
    page.on('response', async r => {
      if (r.request().method() === 'POST' && r.url().endsWith('/api/editor/autocomplete')) {
        const data = await r.json().catch(() => ({}));
        console.log(
          'Completion',
          r.status(),
          r.request().postDataJSON().language,
          data.text?.length ?? data.message,
        );
      }
    });
    const capture = async (label: string) =>
      page.screenshot({ path: info.outputPath(label + '.png') });
    await page.goto('/#/chat');
    await page.getByRole('button', { name: filename, exact: true }).click();
    if (source === 'connected')
      await page.getByRole('button', { name: 'Edit source', exact: true }).click();
    const settings = page.getByRole('button', { name: 'Inline suggestions', exact: true });
    await settings.click();
    const dialog = page.getByRole('dialog').last();
    const select = dialog.getByRole('combobox', { name: 'Autocomplete model' });
    if (source === 'local') {
      await dialog.getByLabel('Model source').selectOption('local');
      const preferred = process.env.CONTENOX_EDITOR_E2E_LOCAL_MODEL;
      if (preferred) await select.selectOption(preferred);
      else await expect(select).not.toHaveValue('', { timeout: 45000 });
    } else {
      const option = select.locator('option').filter({ hasText: cloud! });
      await expect(option.first()).toBeAttached({ timeout: 30000 });
      await select.selectOption((await option.first().getAttribute('value')) as string);
    }
    const expectedMode =
      source === 'local' ? 'Native autocomplete (FIM)' : 'Prompt-based suggestions (emulated)';
    await expect(
      select.locator('optgroup').filter({ has: page.locator('option:checked') }),
    ).toHaveAttribute('label', expectedMode);
    await expect(dialog.locator('strong').filter({ hasText: expectedMode })).toBeVisible();
    await capture('onboarding');
    await dialog.getByRole('button', { name: /^(Test with sample|Download and test)$/ }).click();
    const enable = dialog.getByRole('button', { name: 'Enable suggestions' });
    const issue = dialog.getByRole('alert');
    await dialog.getByLabel('Show suggestions').or(issue).first().waitFor({ timeout: 540000 });
    expect(await issue.allTextContents()).toEqual([]);
    await expect(enable).toBeEnabled();
    expect(calls.every(call => call.prefix === 'At our next meeting, we will ')).toBe(true);
    await dialog
      .getByLabel('Show suggestions')
      .selectOption(source === 'local' ? 'automatic' : 'manual');
    await capture('sample');
    await enable.click();
    const lines = page.locator('.monaco-editor .view-lines:visible').last();
    await lines.locator('.view-line').first().click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('End');
    const prior = await readFile(disk, 'utf8');
    if (source === 'local') await page.keyboard.type('work together to ');
    else await page.getByRole('button', { name: 'Suggest text', exact: true }).click();
    const ghost = page.locator('.monaco-editor .ghost-text-decoration:visible').first();
    // Dismiss on the first rendered frame, while Monaco can still have a
    // pending screen-reader announcement for this suggestion.
    await page.waitForFunction(
      () =>
        document.querySelector('.monaco-editor .ghost-text-decoration')?.getClientRects().length,
      undefined,
      { timeout: 60_000 },
    );
    await page.keyboard.press('Escape');
    expect(calls.at(-1)?.suffix).toBe(after);
    expect(calls.at(-1)?.language).toBe(source === 'local' ? 'plaintext' : 'markdown');
    const prefix = source === 'local' ? before + 'work together to ' : before;
    await expect(ghost).toHaveCount(0);
    expect(await readFile(disk, 'utf8')).toBe(prior);
    await page.keyboard.press('Control+s');
    await expect.poll(() => readFile(disk, 'utf8')).toBe(prefix + after);
    await capture('dismissed');
    await page.keyboard.press('Alt+Backslash');
    await expect(ghost).toBeVisible({ timeout: 60000 });
    await capture('ghost');
    const inserted = (await ghost.innerText()).replace(/\u00a0/g, ' ');
    expect(inserted.trim()).toMatch(/\p{L}/u);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Control+s');
    await expect.poll(() => readFile(disk, 'utf8')).toContain(prefix + inserted);
    const saved = await readFile(disk, 'utf8');
    expect(saved.endsWith(after)).toBe(true);
    expect(saved.split(after.trim())).toHaveLength(2);
    expect(saved.split(before.trim())).toHaveLength(2);
    await capture('accepted');
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+s');
    await expect.poll(() => readFile(disk, 'utf8')).toBe(prefix + after);
    if (source === 'connected') {
      await page.getByRole('button', { name: sourceFile, exact: true }).click();
      await lines.locator('.view-line').nth(1).click();
      await page.keyboard.press('End');
      await page.keyboard.press('Alt+Backslash');
      await expect(ghost).toBeVisible({ timeout: 60000 });
      expect(calls.at(-1)).toMatchObject({
        language: 'javascript',
        prefix: codePrefix,
        suffix: codeSuffix,
      });
      await page.keyboard.press('Tab');
      await page.keyboard.press('Control+s');
      await expect
        .poll(() => readFile(join(workspace!, sourceFile), 'utf8'))
        .not.toBe(codePrefix + codeSuffix);
      const code = await readFile(join(workspace!, sourceFile), 'utf8');
      expect(code.startsWith(codePrefix) && code.endsWith(codeSuffix)).toBe(true);
      await capture('source-file');
    }
    const route = await (await page.request.get('/api/editor/autocomplete')).json();
    const refused = await page.request.post('/api/editor/autocomplete', {
      data: {
        prefix: before,
        language: 'plaintext',
        fingerprint: 'outdated',
        revision: route.revision,
      },
    });
    expect(refused.status()).toBe(409);
    await settings.click();
    await page.getByRole('button', { name: 'Turn off suggestions' }).click();
    await expect(page.getByRole('button', { name: 'Suggest text', exact: true })).toHaveCount(0);
    if (source === 'connected') {
      await page.goto('/#/permissions');
      await page.getByRole('button', { name: 'Edit agents.toml' }).click();
      const config = page.getByRole('dialog', { name: 'agents.toml' });
      await config.getByRole('button', { name: 'Inline suggestions' }).click();
      await expect(page.getByRole('dialog', { name: 'Inline suggestions' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Inline suggestions' })).toHaveCount(0);
      await expect(config).toBeVisible();
    }
    expect(pageErrors).toEqual([]);
  });
}
