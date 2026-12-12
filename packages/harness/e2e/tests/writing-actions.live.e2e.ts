import { expect, test, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const workspace = process.env.CONTENOX_REWRITE_E2E_WORKSPACE;
const model = process.env.CONTENOX_REWRITE_E2E_MODEL;
const cases = [
  {
    lang: 'English',
    ext: 'md',
    action: 'grammar',
    text: 'The meeting notes is ready for Friday.',
    expected: /notes are ready for Friday/i,
  },
  {
    lang: 'German',
    ext: 'txt',
    action: 'grammar',
    text: 'Die Unterlagen ist für Freitag bereit.',
    expected: /Unterlagen sind für Freitag bereit/i,
  },
  {
    lang: 'English',
    ext: 'js',
    action: 'phrasing',
    text: 'Due to the fact that the room is closed, we will meet online on Friday.',
    expected: /Friday/i,
  },
  {
    lang: 'German',
    ext: 'md',
    action: 'phrasing',
    text: 'Aufgrund der Tatsache, dass der Raum geschlossen ist, treffen wir uns am Freitag online.',
    expected: /Freitag/i,
  },
] as const;
const labels = { grammar: 'Fix grammar', phrasing: 'Improve phrasing' };
const editor = (page: Page) => page.locator('.monaco-editor:visible').last();

async function selectPassage(page: Page, length: number, offset: number) {
  await editor(page).locator('.view-line').first().click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Home');
  for (let i = 0; i < offset; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.down('Shift');
  try {
    for (let i = 0; i < length; i++) await page.keyboard.press('ArrowRight');
  } finally {
    await page.keyboard.up('Shift');
  }
}

for (const example of cases) {
  test(
    example.lang + ' ' + example.action + ' supports dismiss, apply and undo',
    async ({ page }, info) => {
      test.skip(
        !workspace || !model,
        'Requires a disposable workspace and an actual configured chat model.',
      );
      test.setTimeout(240_000);
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const { lang, ext, action, text } = example;
      const label = labels[action];
      const name = 'Review-' + Date.now() + '.' + ext;
      const file = join(workspace!, name);
      const comment = ext === 'js' ? '// ' : '';
      const prefix = comment + 'Private working draft\n' + comment;
      const suffix = '\n' + comment + 'Keep this line untouched.\n';
      await writeFile(file, prefix + text + suffix, { flag: 'wx' });
      await page.goto('/#/chat');
      await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
      await page.getByRole('button', { name, exact: true }).click();
      const lines = editor(page).locator('.view-line');
      await expect(lines.first()).toContainText('Private working draft');
      const region = page.getByRole('region', { name: label, exact: true });
      for (const decision of ['Dismiss', 'Apply'] as const) {
        await selectPassage(page, Array.from(text).length, comment.length);
        const button = page.getByRole('button', { name: label, exact: true });
        await expect(button).toBeVisible();
        await expect(button.locator('..')).toContainText(model!);
        const response = page.waitForResponse(
          r => r.url().endsWith('/api/editor/rewrite') && r.request().method() === 'POST',
          { timeout: 100_000 },
        );
        if (lang === 'English' && action === 'grammar' && decision === 'Apply') {
          await page.keyboard.press('F1');
          await page.keyboard.type(label);
          await page.keyboard.press('Enter');
        } else if (lang === 'English' && action === 'phrasing') {
          if (decision === 'Dismiss') {
            await lines.nth(1).click({ button: 'right', position: { x: 46, y: 8 } });
          } else {
            await page.keyboard.press('Shift+F10');
          }
          const item = page.getByRole('menuitem', { name: new RegExp(label) });
          if (decision === 'Dismiss') {
            // Monaco arms mouse-up 100 ms after opening to ignore the opening click.
            await item.click({ delay: 150 });
          } else {
            await expect(item).toBeVisible();
            const count = await page.getByRole('menuitem').count();
            for (let i = 0; i <= count; i++) {
              if (await item.evaluate(el => el.matches(':focus'))) break;
              await page.keyboard.press('ArrowDown');
            }
            await expect(item).toBeFocused();
            await page.keyboard.press('Enter');
          }
        } else {
          await button.click();
        }
        const result = await response;
        expect(result.request().postDataJSON()).toEqual({
          action,
          text,
          revision: expect.any(String),
        });
        expect(result.status(), await result.text()).toBe(200);
        const replacement: string = (await result.json()).replacement;
        expect(replacement).not.toBe(text);
        expect(replacement).toMatch(example.expected);
        if (action === 'phrasing') {
          expect(replacement).toMatch(/online/i);
          expect(replacement).not.toMatch(/Due to the fact that|Aufgrund der Tatsache/i);
        }
        await expect(region.locator('del').first()).toBeVisible();
        if (action === 'grammar') await expect(region.locator('ins').first()).toBeVisible();
        expect(await readFile(file, 'utf8')).toBe(prefix + text + suffix);
        if (decision === 'Dismiss') {
          console.log(model, lang, action, JSON.stringify(replacement));
          await region.scrollIntoViewIfNeeded();
          await page.screenshot({ path: info.outputPath(lang + '-' + action + '.png') });
        }
        if (decision === 'Dismiss' && lang === 'German' && action === 'phrasing') {
          await page.keyboard.press('Escape');
        } else {
          await region.getByRole('button', { name: decision, exact: true }).click();
        }
        await expect(region).toHaveCount(0);
        await page.keyboard.press('Control+s');
        await expect
          .poll(() => readFile(file, 'utf8'))
          .toBe(prefix + (decision === 'Apply' ? replacement : text) + suffix);
        if (decision === 'Apply') {
          await page.keyboard.press('Control+z');
          await page.keyboard.press('Control+s');
          await expect.poll(() => readFile(file, 'utf8')).toBe(prefix + text + suffix);
        }
      }
      expect(errors).toEqual([]);
    },
  );
}

test('typing during a pending edit discards the stale suggestion', async ({ page }) => {
  test.skip(!workspace, 'Requires a disposable workspace.');
  const name = 'Pending-' + Date.now() + '.md';
  const file = join(workspace!, name);
  const passage = 'The notes is ready.';
  const original = 'Private working draft\n' + passage + '\nLast line.';
  await writeFile(file, original, { flag: 'wx' });
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  try {
    await page.route('**/api/editor/rewrite', async route => {
      if (route.request().method() === 'GET') return route.continue();
      await gate;
      await route.fulfill({ json: { replacement: 'A now obsolete edit.' } }).catch(() => {});
    });
    await page.goto('/#/chat');
    await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
    await page.getByRole('button', { name, exact: true }).click();
    await selectPassage(page, passage.length, 0);
    const started = page.waitForRequest(
      r => r.url().endsWith('/api/editor/rewrite') && r.method() === 'POST',
    );
    await page.getByRole('button', { name: 'Fix grammar', exact: true }).click();
    await started;
    await expect(page.getByText('Preparing edit…')).toBeVisible();
    await editor(page).locator('.view-line').first().click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.insertText('My ');
    await expect(page.getByRole('region', { name: 'Fix grammar' })).toHaveCount(0);
    release();
    await page.keyboard.press('Control+s');
    await expect.poll(() => readFile(file, 'utf8')).toBe('My ' + original);
    await expect(page.getByRole('button', { name: 'Apply', exact: true })).toHaveCount(0);
  } finally {
    release();
  }
});

test('undo and save while an earlier save is being acknowledged', async ({ page }) => {
  test.skip(!workspace, 'Requires a disposable workspace.');
  const name = 'Rapid-save-' + Date.now() + '.txt';
  const file = join(workspace!, name);
  await writeFile(file, 'Working draft', { flag: 'wx' });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  await page.getByRole('button', { name, exact: true }).click();
  await editor(page).locator('.view-line').first().click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText(' updated');
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  let puts = 0;
  await page.route('**/api/files?**', async route => {
    if (route.request().method() !== 'PUT') return route.continue();
    if (++puts !== 1) return route.continue();
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  try {
    await page.keyboard.press('Control+s');
    await expect.poll(() => readFile(file, 'utf8')).toBe('Working draft updated');
    await page.keyboard.press('Control+z');
    await expect(editor(page).locator('.view-line').first()).toHaveText('Working draft');
    await page.keyboard.press('Control+s');
    release();
    await expect.poll(() => readFile(file, 'utf8')).toBe('Working draft');
    expect(puts).toBe(2);
  } finally {
    release();
  }
});

test('dismisses the command palette back to the writing caret', async ({ page }) => {
  test.skip(!workspace, 'Requires a disposable workspace.');
  const name = 'Caret-' + Date.now() + '.txt';
  const file = join(workspace!, name);
  await writeFile(file, 'A working note.', { flag: 'wx' });
  await page.goto('/#/chat');
  await page.getByRole('combobox', { name: 'Workspace layout' }).selectOption('editor');
  await page.getByRole('button', { name, exact: true }).click();
  await editor(page).locator('.view-line').first().click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.insertText('Draft: ');
  await page.keyboard.press('Control+s');
  await expect.poll(() => readFile(file, 'utf8')).toBe('Draft: A working note.');
});

test('opens and saves a local draft before connecting an AI provider', async ({ page }) => {
  test.skip(!workspace, 'Requires a disposable workspace.');
  const name = 'Offline-' + Date.now() + '.txt';
  const file = join(workspace!, name);
  await writeFile(file, 'Working draft', { flag: 'wx' });
  await page.route('**/api/setup-status', route =>
    route.fulfill({
      json: {
        backendCount: 0,
        reachableBackendCount: 0,
        backendChecks: [],
        issues: [],
        defaultProvider: '',
        defaultModel: '',
        defaultChain: '',
        hitlPolicyName: '',
      },
    }),
  );
  await page.goto('/#/chat');
  await page.getByRole('button', { name: 'Start writing', exact: true }).click();
  const layout = page.getByRole('combobox', { name: 'Workspace layout' });
  await expect(layout).toHaveValue('editor');
  await page.getByRole('button', { name, exact: true }).click();
  await editor(page).locator('.view-line').first().click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText(' saved offline');
  await page.keyboard.press('Control+s');
  await expect.poll(() => readFile(file, 'utf8')).toBe('Working draft saved offline');
  await page.reload();
  await expect(layout).toHaveValue('editor');
});
