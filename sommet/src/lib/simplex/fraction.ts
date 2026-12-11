/**
 * Représentation exacte d'un nombre rationnel (numérateur / dénominateur) en BigInt.
 * Élimine totalement les erreurs d'arrondi en virgule flottante.
 */
function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0n ? 1n : x;
}

export class Fraction {
  readonly num: bigint;
  readonly den: bigint;

  constructor(num: bigint, den: bigint = 1n) {
    if (den === 0n) {
      throw new Error('Division par zéro dans Fraction');
    }
    if (num === 0n) {
      this.num = 0n;
      this.den = 1n;
      return;
    }
    const sign = den < 0n ? -1n : 1n;
    const n = num * sign;
    const d = den * sign;
    const g = gcd(n, d);
    this.num = n / g;
    this.den = d / g;
  }

  static ZERO = new Fraction(0n, 1n);
  static ONE = new Fraction(1n, 1n);
  static MINUS_ONE = new Fraction(-1n, 1n);

  static from(value: number | string | Fraction): Fraction {
    if (value instanceof Fraction) return value;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        throw new Error(`Valeur numérique invalide: ${value}`);
      }
      if (Number.isInteger(value)) {
        return new Fraction(BigInt(value), 1n);
      }
      // Convertit un décimal fini en chaîne pour préserver la précision exacte
      return Fraction.from(value.toString());
    }
    const trimmed = value.trim().replace(',', '.');
    if (trimmed === '' || trimmed === '-') {
      return Fraction.ZERO;
    }
    if (trimmed.includes('/')) {
      const parts = trimmed.split('/');
      if (parts.length !== 2) throw new Error(`Fraction invalide: ${value}`);
      return new Fraction(BigInt(parts[0].trim()), BigInt(parts[1].trim()));
    }
    if (trimmed.includes('.')) {
      const neg = trimmed.startsWith('-');
      const clean = neg ? trimmed.slice(1) : trimmed;
      const [intPart, decPart] = clean.split('.');
      const digits = decPart.length;
      const den = 10n ** BigInt(digits);
      const raw = BigInt((intPart || '0') + decPart);
      return new Fraction(neg ? -raw : raw, den);
    }
    return new Fraction(BigInt(trimmed), 1n);
  }

  add(other: Fraction): Fraction {
    return new Fraction(this.num * other.den + other.num * this.den, this.den * other.den);
  }

  sub(other: Fraction): Fraction {
    return new Fraction(this.num * other.den - other.num * this.den, this.den * other.den);
  }

  mul(other: Fraction): Fraction {
    return new Fraction(this.num * other.num, this.den * other.den);
  }

  div(other: Fraction): Fraction {
    if (other.num === 0n) throw new Error('Division par zéro');
    return new Fraction(this.num * other.den, this.den * other.num);
  }

  neg(): Fraction {
    return new Fraction(-this.num, this.den);
  }

  abs(): Fraction {
    return new Fraction(this.num < 0n ? -this.num : this.num, this.den);
  }

  cmp(other: Fraction): number {
    const diff = this.num * other.den - other.num * this.den;
    if (diff < 0n) return -1;
    if (diff > 0n) return 1;
    return 0;
  }

  eq(other: Fraction): boolean {
    return this.num === other.num && this.den === other.den;
  }

  lt(other: Fraction): boolean {
    return this.cmp(other) < 0;
  }

  lte(other: Fraction): boolean {
    return this.cmp(other) <= 0;
  }

  gt(other: Fraction): boolean {
    return this.cmp(other) > 0;
  }

  gte(other: Fraction): boolean {
    return this.cmp(other) >= 0;
  }

  isZero(): boolean {
    return this.num === 0n;
  }

  isPos(): boolean {
    return this.num > 0n;
  }

  isNeg(): boolean {
    return this.num < 0n;
  }

  toNumber(): number {
    return Number(this.num) / Number(this.den);
  }

  toString(): string {
    if (this.den === 1n) return this.num.toString();
    return `${this.num}/${this.den}`;
  }

  toDecimal(maxDigits = 4): string {
    if (this.den === 1n) return this.num.toString();
    const val = this.toNumber();
    return Number(val.toFixed(maxDigits)).toString();
  }

  toDisplay(mode: 'fraction' | 'decimal' = 'fraction'): string {
    return mode === 'decimal' ? this.toDecimal() : this.toString();
  }

  toLatex(): string {
    if (this.den === 1n) return this.num.toString();
    if (this.num < 0n) {
      return `-\\frac{${-this.num}}{${this.den}}`;
    }
    return `\\frac{${this.num}}{${this.den}}`;
  }
}
