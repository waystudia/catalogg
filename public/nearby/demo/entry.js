// The interactive map replaces its server-rendered header during startup.
const spacer = document.querySelector('.map-header-spacer');
if (spacer) {
  const link = document.createElement('a');
  link.href = '/nearby/demo/index.html';
  link.textContent = 'Демо';
  link.setAttribute('aria-label', 'Тестовая карта заведений');
  spacer.replaceWith(link);
}
