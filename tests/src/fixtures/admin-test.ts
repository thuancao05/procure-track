import { expect, test as appTest } from './test';

type AdminFixtures = {
  signedInAdmin: void;
};

export const test = appTest.extend<AdminFixtures>({
  signedInAdmin: [
    async ({ loginPage, orderEntryPage }, use, testInfo) => {
      const username = process.env.Admin_username;
      const password = process.env.Admin_password;

      testInfo.skip(
        !username || !password || process.env.ALLOW_MUTATING_E2E !== 'true',
        'Provide admin credentials and ALLOW_MUTATING_E2E=true; this test can write/delete Google Drive and Sheets data.',
      );

      await loginPage.goto();
      const usernameField = loginPage.usernameInput;
      const orderCodeField = orderEntryPage.form.locator('input[name="maDonHang"]');
      await expect(usernameField.or(orderCodeField)).toBeVisible({ timeout: 30_000 });

      if (await usernameField.isVisible()) {
        await loginPage.login(username!, password!);
      }

      await expect(orderCodeField).toBeVisible({ timeout: 30_000 });
      await use();
    },
    { auto: true },
  ],
});

export { expect };
