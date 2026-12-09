import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { RESPONSE_TIMEOUT_MS } from '../config/timeouts';

export type OrderTestData = {
  orderCode: string;
  shippingCode: string;
  date: string;
};

const evidencePng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p7sAAAAASUVORK5CYII=',
  'base64',
);

type CreateOrderResponse = {
  success?: boolean;
  error?: string;
};

export class OrderEntryPage {
  readonly form: Locator;

  constructor(private readonly page: Page) {
    this.form = page.locator('form').filter({ has: page.locator('input[name="maDonHang"]') });
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  async createOrder(data: OrderTestData): Promise<void> {
    const spreadsheetSelect = this.form.locator('select').first();
    await expect(spreadsheetSelect).toBeEnabled();
    await expect(spreadsheetSelect).not.toHaveValue('');

    const channel = this.form.locator('input[name="kenhMua"]').first();
    const paymentMethod = this.form.locator('input[name="phuongThucThanhToan"]').first();
    const firstProduct = this.page.locator('#sku-options option').first();
    const firstShop = this.page.locator('#shop-options option').first();

    await expect(channel).toBeVisible();
    await expect(paymentMethod).toBeVisible();
    await expect(firstProduct).toHaveCount(1);
    await expect(firstShop).toHaveCount(1);

    const sku = await firstProduct.getAttribute('value');
    const shop = await firstShop.getAttribute('value');
    if (!sku || !shop) {
      throw new Error('Cần có ít nhất một SKU và một shop trong danh mục để chạy E2E.');
    }

    await this.form.locator('input[name="ngay"]').fill(data.date);
    await channel.check();
    await this.form.locator('input[name="maDonHang"]').fill(data.orderCode);
    await this.form.locator('input[name="tenShop"]').fill(shop);
    await this.form.locator('input[name="sku"]').fill(sku);
    await this.form.locator('input[name="soLuong"]').fill('2');
    await this.form.locator('input[name="giaGoc"]').fill('125000');
    await this.form.locator('input[name="giaThucTra"]').fill('120000');
    await paymentMethod.check();
    await this.form.locator('input[name="maVanDon"]').fill(data.shippingCode);
    await this.form.locator('input[type="file"]').setInputFiles({
      name: 'playwright-proof.png',
      mimeType: 'image/png',
      buffer: evidencePng,
    });

    await expect(this.form.locator('select[name="tenHangHoa"]')).toHaveValue(/.+/);
    await expect(this.form.locator('img').first()).toBeVisible();

    const responsePromise = this.page.waitForResponse(
      (response) => response.request().method() === 'POST' && /\/api\/procure(?:\?|$)/.test(response.url()),
      { timeout: RESPONSE_TIMEOUT_MS },
    );
    await this.form.locator('button[type="submit"]').click();
    const response = await responsePromise;
    const result: CreateOrderResponse = await response.json();

    if (!response.ok() || !result.success) {
      await this.dismissTopDialog();
      throw new Error(`Tạo đơn hàng thất bại (${response.status()}): ${result.error ?? 'API không xác nhận thành công'}`);
    }

    await this.dismissTopDialog();
  }

  private async dismissTopDialog(): Promise<void> {
    const dialogs = this.page.getByRole('dialog');
    await expect(dialogs).toHaveCount(1);
    const topDialog = dialogs.last();
    await topDialog.getByRole('button').last().click();
  }
}
