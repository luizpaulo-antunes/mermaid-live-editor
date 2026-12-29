import { C, TID } from '#lib/constants.ts';
import { expect, test, type Page } from '@playwright/test';
import { EditorPage } from './test';

const diagramName = 'roundtrip.mmd';
const initialCode = 'graph LR\n  Menu --> OpenedViaMenu';
const editedMarker = 'SavedViaCtrlS';

/** In-memory File System Access mocks so open → Ctrl+S → reopen can run in Chromium. */
const installFileAccessMock = async (page: Page, content: string) => {
  await page.addInitScript(
    ({ name, initial }) => {
      const store = new Map<string, string>([[name, initial]]);
      const handleFor = (fileName: string) => ({
        name: fileName,
        async getFile() {
          return new File([store.get(fileName) ?? ''], fileName, { type: 'text/plain' });
        },
        async createWritable() {
          let body = store.get(fileName) ?? '';
          return {
            async write(data: string) {
              body = data;
            },
            async close() {
              store.set(fileName, body);
            }
          };
        }
      });
      window.showOpenFilePicker = async () => [handleFor(name)];
      window.showSaveFilePicker = async (options?: { suggestedName?: string }) =>
        handleFor(options?.suggestedName ?? name);
    },
    { name: diagramName, initial: content }
  );
};

const startEditor = async (page: Page) => {
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, 'true');
    window.localStorage.setItem('v13CalloutDismissed', 'true');
  }, C.editorChooserDismissedKey);
  const editPage = new EditorPage(page);
  await editPage.start();
  await editPage.toggleSampleDiagrams();
  return editPage;
};

test('saves edits back to the opened file with Ctrl+S', async ({ page }) => {
  await installFileAccessMock(page, initialCode);
  const editPage = await startEditor(page);

  await editPage.openMainMenu();
  await page.getByTestId(TID.menuOpenFile).click();
  await editPage.checkInEditor('OpenedViaMenu');
  await editPage.checkTextInView('OpenedViaMenu');

  await editPage.clearEditor();
  const updatedCode = `graph LR\n  Menu --> ${editedMarker}`;
  await editPage.typeInEditor(updatedCode);
  await editPage.checkTextInView(editedMarker);
  await page.keyboard.press('Control+KeyS');

  await editPage.openMainMenu();
  await page.getByTestId(TID.menuOpenFile).click();
  await editPage.checkInEditor(editedMarker);
  await editPage.checkTextInView(editedMarker);
  await expect(editPage.editor).toContainText(updatedCode);
});
