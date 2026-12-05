export const isVillagePreview = (slug: string) => /^demo-(?:ya-\d+|gm-[a-f0-9]{12})$/.test(slug);
export const orderIntakePausedMessage = 'Заведение временно не принимает заказы.';
export const isOrderIntakePausedError = (error: unknown) => {
  const message = error && typeof error === 'object' && 'message' in error ? error.message : error;
  return typeof message === 'string' && (message.includes('catalog_order_intake_paused') || message === orderIntakePausedMessage);
};
