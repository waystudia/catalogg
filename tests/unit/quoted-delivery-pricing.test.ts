import { describe, expect, it } from 'vitest';
import { resolveDeliveryPricing } from '../../src/shared/deliveryPricing';

describe('delivery quotes and the free delivery threshold', () => {
  it.each([1, 1499])('leaves a courier quote pending below the threshold at %s ₽', (subtotal) => {
    expect(resolveDeliveryPricing({ isDelivery: true, subtotal, freeDeliveryFrom: 1500, deliveryPricingMode: 'quote' }))
      .toEqual({ deliveryFee: 0, requiresQuote: true });
  });
  it.each([1500, 1501])('makes delivery free from the exact threshold at %s ₽', (subtotal) => {
    expect(resolveDeliveryPricing({ isDelivery: true, subtotal, freeDeliveryFrom: 1500, deliveryPricingMode: 'quote' }))
      .toEqual({ deliveryFee: 0, requiresQuote: false });
  });
  it('does not request a courier quote for pickup or dine-in', () => {
    expect(resolveDeliveryPricing({ isDelivery: false, subtotal: 500, freeDeliveryFrom: 1500, deliveryPricingMode: 'quote' }))
      .toEqual({ deliveryFee: 0, requiresQuote: false });
  });
  it('keeps a quote pending when no free threshold is configured', () => {
    expect(resolveDeliveryPricing({ isDelivery: true, subtotal: 5000, freeDeliveryFrom: 0, deliveryPricingMode: 'quote' }))
      .toEqual({ deliveryFee: 0, requiresQuote: true });
  });
  it('preserves the existing fee for an establishment without quote pricing', () => {
    expect(resolveDeliveryPricing({ isDelivery: true, subtotal: 500, freeDeliveryFrom: 1500 }))
      .toEqual({ deliveryFee: 120, requiresQuote: false });
  });
});
