import { ChevronLeft } from 'lucide-react';

export function PageBackButton({ onBack, local = false }: { onBack: () => void; local?: boolean }) {
  return (
    <button
      className="page-back-button"
      data-platform-screen-back={local ? 'local' : undefined}
      type="button"
      aria-label="Назад"
      title="Назад"
      onClick={onBack}
    >
      <ChevronLeft aria-hidden="true" />
    </button>
  );
}
