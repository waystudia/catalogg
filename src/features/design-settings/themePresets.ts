import type { ThemeSettings } from '../../entities/models';

export const darkThemePreset: Partial<ThemeSettings> = {
  background_type: 'color',
  background_color: '#070809',
  background_gradient_from: '#070809',
  background_gradient_to: '#1f2937',
  background_image_url: '',
  card_color: '#121416',
  product_card_color: '#121416',
  product_card_text_color: '#f8f5ef',
  settings_card_color: '#121416',
  settings_card_text_color: '#f8f5ef',
  cart_panel_color: '#111111',
  cart_panel_text_color: '#f8f5ef',
  text_primary: '#f8f5ef',
  text_secondary: '#aaa39a',
  product_title_color: '#f8f5ef',
  category_title_color: '#f8f5ef',
  accent_color: '#e8a23a',
  accent_secondary: '#ffd082',
  card_shadow: '0 18px 46px rgba(0, 0, 0, 0.28)'
};

export const lightThemePreset: Partial<ThemeSettings> = {
  background_type: 'color',
  background_color: '#f7f3ec',
  background_gradient_from: '#f7f3ec',
  background_gradient_to: '#ffffff',
  background_image_url: '',
  card_color: '#ffffff',
  product_card_color: '#ffffff',
  product_card_text_color: '#181510',
  settings_card_color: '#ffffff',
  settings_card_text_color: '#181510',
  cart_panel_color: '#ffffff',
  cart_panel_text_color: '#181510',
  text_primary: '#181510',
  text_secondary: '#766d62',
  product_title_color: '#111827',
  category_title_color: '#ffffff',
  card_shadow: '0 18px 46px rgba(45, 35, 20, 0.12)'
};

function makePalette(
  name: string,
  dark: boolean,
  colors: { background: string; card: string; ink: string; muted: string; accent: string; highlight: string }
) {
  const { background, card, ink, muted, accent, highlight } = colors;
  const patch = {
    ...(dark ? darkThemePreset : lightThemePreset),
    background_color: background,
    background_gradient_from: background,
    background_gradient_to: card,
    card_color: card,
    product_card_color: card,
    product_card_text_color: ink,
    settings_card_color: card,
    settings_card_text_color: ink,
    cart_panel_color: ink,
    cart_panel_text_color: background,
    text_primary: ink,
    text_secondary: muted,
    product_title_color: ink,
    category_title_color: '#ffffff',
    accent_color: accent,
    accent_secondary: highlight
  };
  return { name, patch, swatches: [background, ink, accent, highlight] };
}

export const catalogPalettes = [
  makePalette('Сливки', false, { background: '#faf5ec', card: '#fffdf8', ink: '#33291f', muted: '#79644f', accent: '#e4ab68', highlight: '#f5d49e' }),
  makePalette('Графит', true, { background: '#11151a', card: '#20272d', ink: '#f4f6f8', muted: '#b3bfca', accent: '#9eb9d2', highlight: '#d6e5ee' }),
  makePalette('Шалфей', false, { background: '#eef4e9', card: '#fbfdf7', ink: '#253a2b', muted: '#526c58', accent: '#91b798', highlight: '#cadfc0' }),
  makePalette('Терракота', false, { background: '#fcf0e7', card: '#fffaf5', ink: '#492c24', muted: '#805e52', accent: '#e59b76', highlight: '#f7c29b' }),
  makePalette('Лагуна', false, { background: '#e9f6f5', card: '#f9fefe', ink: '#133d46', muted: '#507078', accent: '#6dc7c9', highlight: '#afe2d7' }),
  makePalette('Слива', true, { background: '#26182c', card: '#39243f', ink: '#fff0fa', muted: '#d6b7cf', accent: '#d397ce', highlight: '#efc0d6' }),
  makePalette('Кобальт', true, { background: '#101d39', card: '#1b3052', ink: '#f1f5ff', muted: '#b1c2df', accent: '#89adff', highlight: '#b7dcff' }),
  makePalette('Лимон', false, { background: '#fcfae9', card: '#fffef6', ink: '#39341a', muted: '#706837', accent: '#e4cd53', highlight: '#f5e9a4' })
];
