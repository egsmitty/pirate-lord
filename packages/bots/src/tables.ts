import { handSize } from '@pirate/engine';
import learned from './tables.json' with { type: 'json' };

/**
 * The learned chances: how often a card takes a trick when its holder wants tricks (W) and
 * when its holder bid zero (W0), for every seat count and hand size. `npm run learn` makes
 * the file; see docs/AI.md.
 */
export class Tables {
  private readonly rows = new Map<number, Float64Array>();

  constructor(data: Record<string, readonly number[]>) {
    for (const [key, values] of Object.entries(data)) {
      const [seats, dealt, wants] = key.split('-').map(Number);
      this.rows.set(this.key(seats!, dealt!, wants === 1), Float64Array.from(values));
    }
  }

  private key(seats: number, dealt: number, wants: boolean): number {
    return seats * 32 + dealt * 2 + (wants ? 1 : 0);
  }

  row(seats: number, dealt: number, wants: boolean): Float64Array {
    return this.rows.get(this.key(seats, dealt, wants))!;
  }

  set(seats: number, dealt: number, wants: boolean, values: Float64Array): void {
    this.rows.set(this.key(seats, dealt, wants), values);
  }
}

export const cells = (): [seats: number, dealt: number][] =>
  [2, 3, 4, 5, 6, 7, 8].flatMap((seats) =>
    Array.from({ length: handSize(10, seats) }, (_, i): [number, number] => [seats, i + 1]),
  );

export const TABLES = new Tables(learned);
