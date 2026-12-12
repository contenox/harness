// Exercise the packaged app or a development build with a disposable profile.
import { _electron as electron, expect } from '@playwright/test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBrowserWorkspace } from './browser-workspace.mjs';

const desktop = resolve(fileURLToPath(new URL('../../../desktop/', import.meta.url)));
const packaged = process.env.CONTENOX_PACKAGED_EXECUTABLE;
const executablePath = packaged
  ? resolve(packaged)
  : createRequire(join(desktop, 'package.json'))('electron');
const runtime = process.env.CONTENOX_RUNTIME_BIN;
if (!packaged && !runtime) throw Error('Set CONTENOX_RUNTIME_BIN to a local runtime build.');
const temp = resolve(tmpdir());
const home = await mkdtemp(join(temp, 'contenox-drafts-'));
const profile = join(home, 'ui');
const project = join(home, 'Contenox Scratchpad');
const env = {
  ...process.env,
  HOME: home,
  USERPROFILE: home,
  APPDATA: join(home, 'appdata'),
  LOCALAPPDATA: join(home, 'local'),
  TEMP: home,
  TMP: home,
  XDG_CONFIG_HOME: join(home, 'config'),
  CONTENOX_UPDATE_CHECK: 'false',
};
if (packaged) delete env.CONTENOX_RUNTIME_BIN;
else env.CONTENOX_RUNTIME_BIN = resolve(runtime);
for (const key of ['CONTENOX_DEV_URL', 'CONTENOX_WORKSPACE', 'RUNTIME_BIN', 'ELECTRON_RUN_AS_NODE'])
  delete env[key];

const file = join(project, 'Release notes.mdx');
const content = '# Release notes\n\n## Availability\n\nFinal draft';
let app;
try {
  for (const dir of [project, profile, env.APPDATA, env.LOCALAPPDATA, env.XDG_CONFIG_HOME])
    await mkdir(dir);
  await writeFile(file, content);
  app = await electron.launch({
    executablePath,
    args: [
      ...(packaged ? [] : [desktop]),
      '--disable-crash-reporter',
      '--user-data-dir=' + profile,
      '--lang=en-US',
    ],
    cwd: desktop,
    env,
    timeout: 25000,
  });
  const page = await app.firstWindow({ timeout: 26000 });
  if (packaged) {
    const version = JSON.parse(await readFile(join(desktop, 'package.json'), 'utf8')).version;
    expect(await app.evaluate(({ app }) => app.isPackaged && app.getVersion())).toBe(version);
    console.log('Testing packaged Contenox', version);
  }
  page.setDefaultTimeout(15000);
  // Only automate the native confirmation response. Keep quit, unload and
  // window lifecycle handling in the real main process.
  await app.evaluate(({ dialog }) => {
    globalThis.draftPrompts = [];
    globalThis.discardDraft = false;
    dialog.showMessageBoxSync = (_window, options) => {
      globalThis.draftPrompts.push(options.message);
      return globalThis.discardDraft ? 1 : 0;
    };
  });
  const prompts = () => app.evaluate(() => globalThis.draftPrompts);
  const open = () =>
    page
      .getByRole('button', { name: basename(file), exact: true })
      .first()
      .click();
  const lines = page.locator('.writing-page .view-line');
  async function append(text) {
    await lines.first().click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.insertText(' ' + text);
    await expect(lines.last()).toContainText(text);
  }
  await page.getByRole('button', { name: /Start writing|Mit dem Schreiben beginnen/ }).click();
  await open();
  await checkBrowserWorkspace(app, page);
  await lines.first().click();
  for (const [command, label] of [
    ['ControlOrMeta+p', 'Files'],
    ['ControlOrMeta+Shift+p', 'Commands'],
  ]) {
    await page.keyboard.press(command);
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog.getByRole('button', { name: label, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.keyboard.press('Escape');
  }
  await append('saved offline');
  await app.evaluate(({ app }) => {
    setTimeout(() => app.quit(), 10);
  });
  await expect.poll(prompts).toHaveLength(1);
  await expect(lines.last()).toContainText('saved offline');
  expect(await readFile(file, 'utf8')).toBe(content);
  await page.keyboard.press('ControlOrMeta+s');
  const saved = content + ' saved offline';
  await expect.poll(() => readFile(file, 'utf8')).toBe(saved);
  await page.reload();
  await open();
  await expect(lines.last()).toContainText('saved offline');
  expect(await prompts()).toHaveLength(1);
  await append('discarded');
  const closed = app.waitForEvent('close', { timeout: 14000 });
  await app.evaluate(({ app }) => {
    globalThis.discardDraft = true;
    setTimeout(() => app.quit(), 10);
  });
  await closed;
  app = undefined;
  expect(await readFile(file, 'utf8')).toBe(saved);
  console.log(
    'Desktop file and command shortcuts, quit veto, save, clean reload and discard passed.',
  );
} finally {
  if (app) {
    await app
      .evaluate(() => {
        globalThis.discardDraft = true;
      })
      .catch(() => {});
    await app.close().catch(() => {});
  }
  // Restrict cleanup to the unique directory allocated for this run.
  if (dirname(resolve(home)) === temp && basename(home).startsWith('contenox-drafts-')) {
    await rm(home, { recursive: true, force: true, maxRetries: 4 });
  }
}
