/** Stable PRNG used by generator version 1. Separate forks prevent naming changes altering recipes. */

export const RNG_VERSION = "fnv1a32-mulberry32-v1";

const UINT32_RANGE = 4_294_967_296;

export const normalizeSeed = (seed: string | number): string =>
  typeof seed === "number" ? String(seed) : seed.normalize("NFC");

export const hashSeed = (seed: string): number => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

export class SeededRandom {
  readonly #rootSeed: string;
  #state: number;

  public constructor(seed: string | number) {
    this.#rootSeed = normalizeSeed(seed);
    this.#state = hashSeed(this.#rootSeed);
  }

  public fork(label: string): SeededRandom {
    return new SeededRandom(`${this.#rootSeed}\u0000${label}`);
  }

  public next(): number {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0;
    let value = this.#state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT32_RANGE;
  }

  public integer(minInclusive: number, maxExclusive: number): number {
    if (!Number.isInteger(minInclusive) || !Number.isInteger(maxExclusive) || maxExclusive <= minInclusive) {
      throw new RangeError("integer bounds must be integers with max > min");
    }
    return minInclusive + Math.floor(this.next() * (maxExclusive - minInclusive));
  }

  public pick<T>(values: readonly T[]): T {
    if (values.length === 0) throw new RangeError("cannot pick from an empty collection");
    const value = values[this.integer(0, values.length)];
    if (value === undefined) throw new RangeError("PRNG selected an out-of-range item");
    return value;
  }

  public shuffle<T>(values: readonly T[]): T[] {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swapIndex = this.integer(0, index + 1);
      const current = result[index];
      const replacement = result[swapIndex];
      if (current === undefined || replacement === undefined) continue;
      result[index] = replacement;
      result[swapIndex] = current;
    }
    return result;
  }

  public weightedPick<T>(values: readonly T[], weight: (value: T) => number): T {
    if (values.length === 0) throw new RangeError("cannot pick from an empty collection");
    const weights = values.map((value) => Math.max(0, weight(value)));
    const total = weights.reduce((sum, value) => sum + value, 0);
    if (total <= 0) return this.pick(values);
    let cursor = this.next() * total;
    for (let index = 0; index < values.length; index += 1) {
      cursor -= weights[index] ?? 0;
      if (cursor <= 0) {
        const selected = values[index];
        if (selected !== undefined) return selected;
      }
    }
    const fallback = values.at(-1);
    if (fallback === undefined) throw new RangeError("cannot pick from an empty collection");
    return fallback;
  }
}
