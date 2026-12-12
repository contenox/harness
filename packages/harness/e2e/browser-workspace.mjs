import { expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';

// Run only from desktop-drafts, in its disposable profile. Use the actual
// installed connector, native tab, and navigation to a local fixture.
export async function checkBrowserWorkspace(app, page) {
  const button = name => page.getByRole('button', { name, exact: true });
  const tab = name => page.getByRole('tab', { name, exact: true });
  const server = createServer((request, response) => {
    response.setHeader('content-type', 'text/html');
    response.end(
      '<title>Release review</title><h1>Review the release</h1><label>Feedback <input autofocus size="42" oninput="document.title=this.value"></label>',
    );
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/review';
    const native = () =>
      app.evaluate(({ BrowserWindow }) => {
        const view = BrowserWindow.getAllWindows()[0]?.contentView.children.find(
          v => v.webContents,
        );
        return view
          ? { id: view.webContents.id, url: view.webContents.getURL(), x: view.getBounds().x }
          : null;
      });
    const toolbar = page.getByRole('banner');
    await toolbar.getByRole('button', { name: 'Install Browser', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Install', exact: true }).click();
    const address = page.getByRole('textbox', { name: 'Web address' });
    await expect.poll(async () => (await native())?.x).toBeGreaterThanOrEqual(0);
    await address.fill(url);
    await address.press('Enter');
    await expect.poll(async () => (await native())?.url).toBe(url);
    await expect(tab('Browser')).toHaveAttribute('aria-selected', 'true');
    const id = (await native()).id;
    const review = () =>
      app.evaluate(({ BrowserWindow }) => {
        const view = BrowserWindow.getAllWindows()[0].contentView.children.find(v => v.webContents);
        return view.webContents.getTitle();
      });
    await expect.poll(review).toBe('Release review');
    const feedback = 'The migration guide is ready.';
    await app.evaluate(async ({ BrowserWindow }, text) => {
      const view = BrowserWindow.getAllWindows()[0].contentView.children.find(v => v.webContents);
      view.webContents.focus();
      await view.webContents.insertText(text);
    }, feedback);
    await expect.poll(review).toBe(feedback);
    await tab('Release notes.mdx').click();
    await toolbar.getByRole('button', { name: 'Browser', exact: true }).click();
    await expect(tab('Browser')).toHaveAttribute('aria-selected', 'true');
    await expect(address).toHaveValue(url);
    await expect.poll(async () => (await native())?.x).toBeGreaterThan(0);
    await tab('Release notes.mdx').click();
    await expect.poll(async () => (await native())?.x).toBeLessThan(0);
    await button('Chat').click();
    await button('Float chat').click();
    const chat = page.getByRole('region', { name: 'Chat', exact: true });
    await expect(chat).toHaveAttribute('data-placement', 'floating');
    await tab('Browser').click();
    await expect(chat).toHaveAttribute('data-placement', 'docked');
    await expect(address).toHaveValue(url);
    expect((await native()).id).toBe(id);
    await button('Minimize chat').click();
    await toolbar.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(chat).toBeHidden();
    await expect.poll(async () => (await native())?.x).toBeLessThan(0);
    await page.keyboard.press('ControlOrMeta+Shift+p');
    const palette = page.getByRole('dialog', { name: 'Command palette' });
    await palette.getByRole('combobox').fill('Browser');
    await palette.getByRole('option').filter({ hasText: 'Browser' }).first().click();
    await expect.poll(async () => (await native())?.x).toBeGreaterThan(0);
    expect(await native()).toMatchObject({ id, url });
    await expect.poll(review).toBe(feedback);
    if (process.env.CONTENOX_WORKBENCH_SHOTS) {
      const path = join(process.env.CONTENOX_WORKBENCH_SHOTS, 'desktop-browser.png');
      // A renderer screenshot omits native WebContentsView children.
      const png = await app.evaluate(async ({ BrowserWindow, desktopCapturer }) => {
        const window = BrowserWindow.getAllWindows()[0];
        const id = window.getMediaSourceId();
        const { width, height } = window.getBounds();
        const sources = await desktopCapturer.getSources({
          types: ['window'],
          thumbnailSize: { width, height },
        });
        const own = sources.find(item => item.id === id);
        if (!own || own.thumbnail.isEmpty()) throw Error('Could not capture the test window');
        return own.thumbnail.toPNG().toString('base64');
      });
      await writeFile(path, Buffer.from(png, 'base64'));
    }
    await button('Close browser').click();
    await expect.poll(native).toBeNull();
    await expect(tab('Browser')).toBeHidden();
    await tab('Release notes.mdx').click();
    console.log('Native tab installation, page, chat docking, switching, and close passed.');
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
