import { expect, test } from '@playwright/test';

test('workspace search reviews the embedding destination before enabling and can pause it', async ({
  page,
}) => {
  const choice = {
    provider: 'connection:aws',
    label: 'My AWS account',
    model: 'amazon.titan-embed-text-v2:0',
  };
  let enabled = false;
  await page.route('**/api/workspace-search/setup', async route => {
    if (route.request().method() === 'PUT') {
      const request = route.request().postDataJSON();
      expect(request.revision).toBe('current');
      if (request.enabled) {
        expect(request.model).toBe(choice.model);
        expect(request.provider).toBe(choice.provider);
      }
      enabled = request.enabled;
    }
    return route.fulfill({
      json: {
        model: enabled ? choice.model : '',
        revision: 'current',
        provider: choice.provider,
        enabled,
        choices: [choice],
      },
    });
  });
  await page.goto('/#/backends?tab=providers');
  await page
    .getByRole('combobox', { name: 'Embedding model' })
    .selectOption({ label: choice.label + ' · ' + choice.model });
  await expect(
    page.getByText('When your assistant searches, Contenox sends', { exact: false }),
  ).toContainText(choice.label);
  expect(enabled).toBe(false);
  await page.getByRole('button', { name: 'Enable workspace search' }).click();
  await expect(page.getByText('Workspace search enabled', { exact: false })).toContainText(
    choice.model,
  );
  await page.getByRole('button', { name: 'Pause search' }).click();
  await expect(page.getByRole('button', { name: 'Pause search' })).toHaveCount(0);
  expect(enabled).toBe(false);
});

test('explains how to renew an expired AWS login during search setup', async ({ page }) => {
  const choice = {
    provider: 'connection:aws',
    label: 'AWS',
    model: 'amazon.titan-embed-text-v2:0',
  };
  await page.route('**/api/workspace-search/setup', route => {
    if (route.request().method() === 'PUT') {
      return route.fulfill({
        status: 422,
        json: { code: 'aws_credentials_expired', message: 'Expired token' },
      });
    }
    return route.fulfill({ json: { enabled: false, revision: 'current', choices: [choice] } });
  });
  await page.goto('/#/backends?tab=providers');
  await page
    .getByRole('combobox', { name: 'Embedding model' })
    .selectOption({ label: choice.label + ' · ' + choice.model });
  await page.getByRole('button', { name: 'Enable workspace search' }).click();
  await expect(page.getByRole('alert')).toContainText('Renew your AWS login');
});
