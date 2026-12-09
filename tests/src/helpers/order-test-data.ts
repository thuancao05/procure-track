import { randomUUID } from 'node:crypto';
import type { OrderTestData } from '../pages/order-entry.page';

export function createOrderTestData(): OrderTestData {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const date = `${parts.find((part) => part.type === 'year')?.value}-${parts.find((part) => part.type === 'month')?.value}-${parts.find((part) => part.type === 'day')?.value}`;

  return {
    orderCode: `PW-${suffix}`,
    shippingCode: `PW-TRACK-${suffix}`,
    date,
  };
}
