import { expect, test } from '@playwright/test';

// The runner provides a disposable workspace containing meeting.md, an AWS Nova
// chat route, and either a clean model inventory or an unassigned local artifact.
test('hardware recommendation enables local retrieval through a real model tool call', async ({
  page,
}, info) => {
  const name = process.env.CONTENOX_E2E_EMBEDDING_MODEL;
  test.skip(!name, 'Set CONTENOX_E2E_EMBEDDING_MODEL in a disposable live retrieval fixture.');
  test.setTimeout(12 * 60_000);
  await page.goto('/#/backends?tab=providers');
  await page.getByRole('link', { name: 'Choose a model for this computer' }).click();
  const hardware = await (await page.request.get('/api/local-ai/hardware')).json();
  expect(hardware.embeddingRecommendation).toBe(name);
  const library = await (await page.request.get('/api/local-ai/models')).json();
  const model = library.find((m: { name: string }) => m.name === name);
  expect(model).toBeDefined();
  expect(model.searchEnabled).toBeFalsy();
  const search = page.getByRole('heading', { name: 'Search my workspace' }).locator('..');
  await expect(search).toContainText(model.label);
  const action = search.getByRole('button', {
    name: model.installed ? 'Enable workspace search' : 'Download and enable search',
  });
  await expect(action).toBeEnabled();
  await page.screenshot({
    path: info.outputPath(model.installed ? 'installed.png' : 'first-run.png'),
  });
  await action.click();
  const status = search.getByText('Workspace search enabled', { exact: true });
  await expect(status.or(page.getByRole('alert')).first()).toBeVisible({ timeout: 540_000 });
  await expect(status).toBeVisible();
  await page.screenshot({ path: info.outputPath('enabled.png') });
  await page.goto('/#/chat');
  await page
    .getByRole('textbox', { name: /Message the agent/ })
    .fill(
      'What designation did we approve for our trial rollout? Find it in the minutes and cite the file and lines.',
    );
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  const main = page.getByRole('main');
  await expect(main).toContainText('KESTREL-3947', { timeout: 120_000 });
  await expect(main).toContainText('workspace_search');
  await expect(main).toContainText('meeting.md');
  await page.screenshot({ path: info.outputPath('retrieved.png') });
});
