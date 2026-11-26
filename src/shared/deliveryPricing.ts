export function resolveDeliveryPricing({
  isDelivery,
  subtotal,
  freeDeliveryFrom,
  deliveryPricingMode
}: {
  isDelivery: boolean;
  subtotal: number;
  freeDeliveryFrom: number;
  deliveryPricingMode?: 'quote';
}) {
  const isFree = freeDeliveryFrom > 0 && subtotal >= freeDeliveryFrom;
  if (deliveryPricingMode === 'quote') {
    return { deliveryFee: 0, requiresQuote: isDelivery && !isFree };
  }
  return {
    deliveryFee: isDelivery && subtotal > 0 && subtotal < freeDeliveryFrom ? 120 : 0,
    requiresQuote: false
  };
}
