import { useEffect, useRef, type ReactNode } from 'react';
import { CardFace } from '../art/CardFace';
import type { Card } from '@pirate/engine';
import type { Speed } from '@pirate/server/protocol';

const ICONS = {
  back: 'M11 5 4 12 11 19M5 12H20',
  leave: 'M10 4H4V20H10M9 12H20M15 7 20 12 15 17',
  next: 'M13 5 20 12 13 19M19 12H4',
  add: 'M12 4V20M4 12H20',
  join: 'M4 8V4H8M16 4H20V8M20 16V20H16M8 20H4V16M8 12H16',
  bot: 'M5 9H19V19H5ZM12 9V4M9 13V14.5M15 13V14.5M2 13V15M22 13V15',
  trophy: 'M7 4H17V10A5 5 0 0 1 7 10ZM7 6H3Q3 11 8 11M17 6H21Q21 11 16 11M12 15V20M8 20H16',
  book: 'M12 6Q8 3 3 5V19Q8 17 12 20 16 17 21 19V5Q16 3 12 6ZM12 6V20',
  share: 'M12 15V3M7 8 12 3 17 8M5 13V20H19V13',
  edit: 'M4 20V16L15 5 19 9 8 20ZM13 7 17 11',
  swap: 'M4 8H19M15 4 19 8 15 12M20 16H5M9 12 5 16 9 20',
} as const;

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="icon-line" viewBox="0 0 24 24" aria-hidden>
    <path d={ICONS[name]} />
  </svg>
);

/** A table's code, one letter to a box, so it can be read out across the room. */
export const Code = ({ code }: { code: string }) => (
  <strong className="code">
    {[...code].map((letter, i) => (
      <span key={i}>{letter}</span>
    ))}
  </strong>
);

/** How fast bots play and tricks are swept away. Only the host decides. */
export function SpeedChoice({
  speed,
  onChange,
}: {
  speed: Speed;
  onChange: (speed: Speed) => void;
}) {
  return (
    <div className="speeds" role="radiogroup" aria-label="Game speed">
      <b aria-hidden>Speed</b>
      {(['calm', 'steady', 'quick'] as const).map((it) => (
        <button
          key={it}
          type="button"
          role="radio"
          aria-checked={it === speed}
          onClick={() => onChange(it)}
        >
          {{ calm: 'Calm', steady: 'Steady', quick: 'Quick' }[it]}
        </button>
      ))}
    </div>
  );
}

/** The few building blocks every screen shares. */
export function Button({
  children,
  onClick,
  kind = 'plain',
  icon,
  disabled = false,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  /** `wood` leads away from here: back, leave, somebody else. */
  kind?: 'main' | 'plain' | 'danger' | 'wood';
  icon?: keyof typeof ICONS;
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
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

/** A panel over the screen. What is under it stays exactly as it was. */
export function Sheet({
  title,
  heading = title,
  onClose,
  children,
  footer,
  className = '',
}: {
  title: string;
  /** When the title is more than words. */
  heading?: ReactNode;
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
          <h2>{heading}</h2>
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
  no = 'Cancel',
  onYes,
  onNo,
}: {
  title: string;
  children: ReactNode;
  yes: string;
  no?: string;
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
          <Button onClick={onNo}>{no}</Button>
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
