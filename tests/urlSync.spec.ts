import { TID } from '#lib/constants.ts';
import { expect, test } from './test';

test('does not update the address bar while URL sync is off', async ({ editPage, page }) => {
  await page.getByRole('button', { name: 'Share' }).click();
  const toggle = page.getByTestId(TID.urlSyncToggle);
  await expect(toggle).toBeVisible();
  await toggle.click();

  const urlBefore = page.url();
  expect(urlBefore).not.toMatch(/#pako:/);

  await editPage.clearEditor();
  await editPage.typeInEditor('flowchart TD\n  Quiet[No hash updates]');
  await editPage.checkTextInView('No hash updates');

  // Hash updates are debounced (250ms); wait long enough for a sync-on edit to have landed.
  await page.waitForTimeout(800);
  expect(page.url()).toBe(urlBefore);
});
