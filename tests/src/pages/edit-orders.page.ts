import type { Locator, Page, Response } from '@playwright/test';
import { expect } from '@playwright/test';
import { RESPONSE_TIMEOUT_MS } from '../config/timeouts';

type EditOrderResponse = {
  success?: boolean;
  error?: string;
  row?: { maDonHang?: string };
  images?: unknown[];
};

export class EditOrdersPage {
  readonly dialog: Locator;

  constructor(private readonly page: Page) {
    this.dialog = page.getByRole('dialog').last();
  }

  async goto(): Promise<void> {
    await this.page.goto('/orders/edit');
  }

  orderRow(orderCode: string): Locator {
    return this.page.getByRole('row').filter({ hasText: orderCode });
  }

  async openOrder(orderCode: string): Promise<Response> {
    const row = this.orderRow(orderCode);
    await expect(row).toBeVisible({ timeout: 30_000 });
    const responsePromise = this.page.waitForResponse(
      (response) => response.request().method() === 'GET' && /\/api\/procure\/edit(?:\?|$)/.test(response.url()),
      { timeout: RESPONSE_TIMEOUT_MS },
    );
    await row.getByRole('button', { name: 'Chỉnh sửa' }).click();
    const response = await responsePromise;
    expect(response.ok(), `Tải chi tiết đơn hàng phải trả HTTP 2xx (nhận ${response.status()})`).toBeTruthy();
    const body = await response.json() as EditOrderResponse;
    expect(body.success, 'Kết quả tải chi tiết đơn hàng').toBe(true);
    expect(body.row?.maDonHang, 'Mã đơn hàng trong dữ liệu trả về').toBe(orderCode);
    expect(Array.isArray(body.images), 'Danh sách ảnh chứng từ trả về').toBe(true);
    await expect(this.dialog.locator('input[name="maDonHang"]')).toHaveValue(orderCode);
    return response;
  }

  async saveQuantity(quantity: number): Promise<Response> {
    await this.dialog.locator('input[name="soLuong"]').fill(String(quantity));
    const responsePromise = this.page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && /\/api\/procure\/edit(?:\?|$)/.test(response.url()),
      { timeout: RESPONSE_TIMEOUT_MS },
    );
    await this.dialog.locator('form button[type="submit"]').click();
    const response = await responsePromise;
    expect(response.ok(), `Cập nhật đơn hàng phải trả HTTP 2xx (nhận ${response.status()})`).toBeTruthy();
    const body = await response.json() as { success?: boolean; error?: string };
    expect(body.success, 'Kết quả cập nhật đơn hàng').toBe(true);
    await expect(this.page.getByRole('dialog')).toHaveCount(2);
    await this.dismissTopDialog();
    await expect(this.dialog).toBeHidden();
    return response;
  }

  async deleteOrder(): Promise<Response> {
    await this.dialog.locator('form > div:last-child button[type="button"]').first().click();
    const confirmation = this.page.getByRole('dialog').last();
    const responsePromise = this.page.waitForResponse(
      (response) => response.request().method() === 'DELETE' && /\/api\/procure\/edit(?:\?|$)/.test(response.url()),
      { timeout: RESPONSE_TIMEOUT_MS },
    );
    await confirmation.getByRole('button').last().click();
    const response = await responsePromise;
    expect(response.ok(), `Xóa đơn hàng phải trả HTTP 2xx (nhận ${response.status()})`).toBeTruthy();
    const body = await response.json() as { success?: boolean; error?: string };
    expect(body.success, 'Kết quả xóa đơn hàng').toBe(true);
    await expect(this.page.getByRole('dialog')).toHaveCount(2);
    await this.dismissTopDialog();
    await expect(this.page.getByRole('dialog')).toHaveCount(0);
    return response;
  }

  async deleteIfPresent(orderCode: string): Promise<void> {
    await this.goto();
    const row = this.orderRow(orderCode);
    await expect(row).toBeVisible({ timeout: 30_000 });

    await this.openOrder(orderCode);
    await this.deleteOrder();
    await expect(row).toHaveCount(0);
  }

  private async dismissTopDialog(): Promise<void> {
    const topDialog = this.page.getByRole('dialog').last();
    await topDialog.getByRole('button').last().click();
  }
}
