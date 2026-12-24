import { useEffect, useRef, type ReactNode } from 'react';
import { CardFace } from '../art/CardFace';
import type { Card } from '@pirate/engine';

/** The few building blocks every screen shares. */
export function Button({
  children,
  onClick,
  kind = 'plain',
  disabled = false,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  kind?: 'main' | 'plain' | 'danger' | 'quiet';
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={`button ${kind}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      {children}
    </button>
  );
}

/** A panel over the screen. What is under it stays exactly as it was. */
export function Sheet({
  title,
  onClose,
  children,
  footer,
  className = '',
}: {
  title: string;
  onClose?: (() => void) | undefined;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div
        ref={panel}
        className={`sheet ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === 'Escape' && onClose?.()}
      >
        <header>
          <h2>{title}</h2>
          {onClose && (
            <button type="button" className="close" onClick={onClose} aria-label="Close">
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M5 5 19 19M19 5 5 19" />
              </svg>
            </button>
          )}
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

export function Confirm({
  title,
  children,
  yes,
  onYes,
  onNo,
}: {
  title: string;
  children: ReactNode;
  yes: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <Sheet
      title={title}
      onClose={onNo}
      className="small"
      footer={
        <>
          <Button onClick={onNo}>Cancel</Button>
          <Button kind="danger" onClick={onYes}>
            {yes}
          </Button>
        </>
      }
    >
      {children}
    </Sheet>
  );
}

/** A small picture of a card for the rules pages. */
export const MiniCard = ({ card, label }: { card: Card; label: string }) => (
  <span className="mini" role="img" aria-label={label}>
    <CardFace card={card} />
  </span>
);
