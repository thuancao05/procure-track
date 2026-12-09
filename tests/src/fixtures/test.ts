import { test as base, expect } from '@playwright/test';
import { EditOrdersPage } from '../pages/edit-orders.page';
import { LoginPage } from '../pages/login.page';
import { OrderEntryPage } from '../pages/order-entry.page';

type AppFixtures = {
  editOrdersPage: EditOrdersPage;
  loginPage: LoginPage;
  orderEntryPage: OrderEntryPage;
};

export const test = base.extend<AppFixtures>({
  editOrdersPage: async ({ page }, use) => {
    await use(new EditOrdersPage(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  orderEntryPage: async ({ page }, use) => {
    await use(new OrderEntryPage(page));
  },
});

export { expect };
