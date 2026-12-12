import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  expectPermissionCard,
  newChat,
  pickPolicy,
  send,
  setDialog,
  workDir,
  writeFileDialog,
} from './support';

test('Stop retires the pending write in Inbox after reload', async ({ page }, info) => {
  const path = 'cancelled-write.txt';
  const pending = async () => {
    const response = await page.request.get('/api/approvals');
    expect(response.ok()).toBe(true);
    return JSON.stringify(await response.json()).includes(path);
  };
  setDialog(writeFileDialog(path, 'never written'));
  await newChat(page);
  await pickPolicy(page, 'ask_always');
  await send(page, 'Draft ' + path);
  await expectPermissionCard(page, 'local_fs.write_file: ' + path);
  await expect.poll(pending).toBe(true);
  const navigation = page.getByRole('button', { name: /^Navigation/ });
  await navigation.click();
  await expect(navigation).toHaveAttribute('aria-expanded', 'false');
  await expect(navigation).toContainText('1', { timeout: 15000 });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect.poll(pending, { timeout: 10000 }).toBe(false);
  await expect(navigation).not.toContainText('1', { timeout: 15000 });
  await navigation.click();
  await page.getByRole('link', { name: /Inbox/ }).first().click();
  await expect(page).toHaveURL(/#\/inbox/);
  await page.reload();
  await expect(page.getByText('What came back', { exact: true })).toBeVisible();
  await expect(page.getByText(path, { exact: true })).toHaveCount(0);
  expect(existsSync(join(workDir(), path))).toBe(false);
  await page.screenshot({ path: info.outputPath('inbox-after-stop.png') });
});
