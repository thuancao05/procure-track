import { expect, test } from '../../src/fixtures/admin-test';
import { createOrderTestData } from '../../src/helpers/order-test-data';

test('creates, edits, and deletes the same order', async ({ orderEntryPage, editOrdersPage }) => {
  const order = createOrderTestData();
  const cleanupState = { created: false, deleted: false };

  try {
    await test.step('Create one order with all required details and proof image', async () => {
      await orderEntryPage.createOrder(order);
      cleanupState.created = true;
      await editOrdersPage.goto();
      const row = editOrdersPage.orderRow(order.orderCode);
      await expect(row).toBeVisible({ timeout: 30_000 });
      await expect(row).toContainText(order.shippingCode);
    });

    await test.step('Edit the order created in the previous step', async () => {
      await editOrdersPage.openOrder(order.orderCode);
      await editOrdersPage.saveQuantity(3);
      await expect(editOrdersPage.orderRow(order.orderCode).getByRole('cell').nth(7)).toHaveText('3');
    });

    await test.step('Delete that same order and its evidence folder', async () => {
      await editOrdersPage.openOrder(order.orderCode);
      await editOrdersPage.deleteOrder();
      cleanupState.deleted = true;
      await expect(editOrdersPage.orderRow(order.orderCode)).toHaveCount(0);
    });
  } finally {
    if (cleanupState.created && !cleanupState.deleted) {
      await editOrdersPage.deleteIfPresent(order.orderCode);
    }
  }
});
