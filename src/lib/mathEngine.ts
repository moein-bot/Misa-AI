// Safe zero-eval recursive-descent scientific math parser & bilingual unit converter

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeNumerals(input: string): string {
  let out = '';
  for (const ch of input) {
    const pIdx = PERSIAN_DIGITS.indexOf(ch);
    if (pIdx !== -1) {
      out += String(pIdx);
      continue;
    }
    const aIdx = ARABIC_DIGITS.indexOf(ch);
    if (aIdx !== -1) {
      out += String(aIdx);
      continue;
    }
    out += ch;
  }
  return out
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−|–|—/g, '-')
    .replace(/،/g, ',')
    .replace(/π/g, 'pi');
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Invalid number');
        numStr += expr[i++];
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) throw new Error('Invalid number');
      tokens.push({ type: 'number', value });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i++];
      }
      tokens.push({ type: 'ident', value: ident.toLowerCase() });
      continue;
    }
    if ('+-*/^%!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    throw new Error(`Unexpected character: ${ch}`);
  }
  return tokens;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) {
    throw new Error('Factorial out of range');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function evaluateMathExpression(
  rawInput: string,
  useDegrees = true,
): { ok: true; value: number; formatted: string } | { ok: false; error: string } {
  try {
    const cleaned = normalizeNumerals(rawInput).trim();
    if (!cleaned || cleaned.length > 200) {
      return { ok: false, error: 'Empty or too long expression' };
    }
    const tokens = tokenize(cleaned);
    if (tokens.length === 0) return { ok: false, error: 'Empty expression' };

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const toRad = (x: number) => (useDegrees ? (x * Math.PI) / 180 : x);
    const fromRad = (x: number) => (useDegrees ? (x * 180) / Math.PI : x);

    function parseExpression(): number {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[+-]$/)) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm(): number {
      let left = parsePower();
      while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[*/%]$/)) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parsePower();
        if (op === '*') left *= right;
        else if (op === '/') {
          if (right === 0) throw new Error('Division by zero');
          left /= right;
        } else {
          left %= right;
        }
      }
      return left;
    }

    function parsePower(): number {
      const base = parseUnary();
      if (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '^') {
        consume();
        const exponent = parsePower();
        return Math.pow(base, exponent);
      }
      return base;
    }

    function parseUnary(): number {
      if (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '+') {
        consume();
        return parseUnary();
      }
      if (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '-') {
        consume();
        return -parseUnary();
      }
      return parsePostfix();
    }

    function parsePostfix(): number {
      let val = parsePrimary();
      while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '!') {
        consume();
        val = factorial(val);
      }
      return val;
    }

    function parsePrimary(): number {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression');

      if (tok.type === 'number') {
        consume();
        return tok.value;
      }

      if (tok.type === 'lparen') {
        consume();
        const val = parseExpression();
        if (peek()?.type !== 'rparen') throw new Error('Missing closing parenthesis');
        consume();
        return val;
      }

      if (tok.type === 'ident') {
        consume();
        const name = tok.value;
        if (name === 'pi') return Math.PI;
        if (name === 'e') return Math.E;
        if (name === 'tau') return Math.PI * 2;

        if (peek()?.type !== 'lparen') {
          throw new Error(`Unknown identifier: ${name}`);
        }
        consume(); // lparen
        const args: number[] = [];
        if (peek()?.type !== 'rparen') {
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        if (peek()?.type !== 'rparen') throw new Error('Missing closing parenthesis');
        consume();

        const x = args[0];
        if (x === undefined) throw new Error(`Function ${name} requires an argument`);

        switch (name) {
          case 'sin':
            return Math.sin(toRad(x));
          case 'cos':
            return Math.cos(toRad(x));
          case 'tan':
            return Math.tan(toRad(x));
          case 'asin':
            return fromRad(Math.asin(x));
          case 'acos':
            return fromRad(Math.acos(x));
          case 'atan':
            return fromRad(Math.atan(x));
          case 'sqrt':
            if (x < 0) throw new Error('Negative sqrt');
            return Math.sqrt(x);
          case 'cbrt':
            return Math.cbrt(x);
          case 'abs':
            return Math.abs(x);
          case 'log':
            return Math.log10(x);
          case 'ln':
            return Math.log(x);
          case 'exp':
            return Math.exp(x);
          case 'floor':
            return Math.floor(x);
          case 'ceil':
            return Math.ceil(x);
          case 'round':
            return Math.round(x);
          case 'pow':
            if (args[1] === undefined) throw new Error('pow needs 2 args');
            return Math.pow(x, args[1]);
          case 'max':
            return Math.max(...args);
          case 'min':
            return Math.min(...args);
          default:
            throw new Error(`Unsupported function: ${name}`);
        }
      }

      throw new Error('Unexpected token');
    }

    const result = parseExpression();
    if (pos !== tokens.length) throw new Error('Trailing tokens');
    if (!Number.isFinite(result)) throw new Error('Result is not finite');

    const rounded = Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
    const formatted = Number.isInteger(rounded)
      ? rounded.toLocaleString('en-US')
      : String(rounded);

    return { ok: true, value: rounded, formatted };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid expression' };
  }
}

export type UnitCategoryId = 'length' | 'mass' | 'temperature' | 'speed' | 'data' | 'time';

export interface UnitDef {
  id: string;
  labelFa: string;
  labelEn: string;
  aliases: string[];
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

export interface UnitCategory {
  id: UnitCategoryId;
  labelFa: string;
  labelEn: string;
  units: UnitDef[];
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    labelFa: 'طول و فاصله',
    labelEn: 'Length',
    units: [
      { id: 'm', labelFa: 'متر', labelEn: 'Meters (m)', aliases: ['m', 'meter', 'meters', 'متر'], toBase: (v) => v, fromBase: (v) => v },
      { id: 'km', labelFa: 'کیلومتر', labelEn: 'Kilometers (km)', aliases: ['km', 'kilometer', 'kilometers', 'کیلومتر'], toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      { id: 'cm', labelFa: 'سانتی‌متر', labelEn: 'Centimeters (cm)', aliases: ['cm', 'centimeter', 'سانتی‌متر', 'سانتیمتر'], toBase: (v) => v / 100, fromBase: (v) => v * 100 },
      { id: 'mm', labelFa: 'میلی‌متر', labelEn: 'Millimeters (mm)', aliases: ['mm', 'millimeter', 'میلی‌متر', 'میلیمتر'], toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      { id: 'mi', labelFa: 'مایل', labelEn: 'Miles (mi)', aliases: ['mi', 'mile', 'miles', 'مایل'], toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
      { id: 'ft', labelFa: 'فوت', labelEn: 'Feet (ft)', aliases: ['ft', 'foot', 'feet', 'فوت'], toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
      { id: 'in', labelFa: 'اینچ', labelEn: 'Inches (in)', aliases: ['in', 'inch', 'inches', 'اینچ'], toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
    ],
  },
  {
    id: 'mass',
    labelFa: 'وزن و جرم',
    labelEn: 'Mass',
    units: [
      { id: 'kg', labelFa: 'کیلوگرم', labelEn: 'Kilograms (kg)', aliases: ['kg', 'kilogram', 'kilograms', 'کیلوگرم', 'کیلو'], toBase: (v) => v, fromBase: (v) => v },
      { id: 'g', labelFa: 'گرم', labelEn: 'Grams (g)', aliases: ['g', 'gram', 'grams', 'گرم'], toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      { id: 'lb', labelFa: 'پوند', labelEn: 'Pounds (lb)', aliases: ['lb', 'lbs', 'pound', 'pounds', 'پوند'], toBase: (v) => v * 0.45359237, fromBase: (v) => v / 0.45359237 },
      { id: 'oz', labelFa: 'اونس', labelEn: 'Ounces (oz)', aliases: ['oz', 'ounce', 'ounces', 'اونس'], toBase: (v) => v * 0.02834952, fromBase: (v) => v / 0.02834952 },
      { id: 'ton', labelFa: 'تن', labelEn: 'Metric Tons (t)', aliases: ['ton', 'tons', 'tonne', 'تن'], toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    ],
  },
  {
    id: 'temperature',
    labelFa: 'دما',
    labelEn: 'Temperature',
    units: [
      { id: 'c', labelFa: 'سانتی‌گراد', labelEn: 'Celsius (°C)', aliases: ['c', 'celsius', 'سانتی‌گراد', 'سانتیگراد', 'سلسیوس'], toBase: (v) => v, fromBase: (v) => v },
      { id: 'f', labelFa: 'فارنهایت', labelEn: 'Fahrenheit (°F)', aliases: ['f', 'fahrenheit', 'فارنهایت'], toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      { id: 'k', labelFa: 'کلوین', labelEn: 'Kelvin (K)', aliases: ['k', 'kelvin', 'کلوین'], toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  {
    id: 'speed',
    labelFa: 'سرعت',
    labelEn: 'Speed',
    units: [
      { id: 'kmh', labelFa: 'کیلومتر بر ساعت', labelEn: 'km/h', aliases: ['kmh', 'km/h', 'kph', 'کیلومتر بر ساعت'], toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
      { id: 'ms', labelFa: 'متر بر ثانیه', labelEn: 'm/s', aliases: ['ms', 'm/s', 'متر بر ثانیه'], toBase: (v) => v, fromBase: (v) => v },
      { id: 'mph', labelFa: 'مایل بر ساعت', labelEn: 'mph', aliases: ['mph', 'مایل بر ساعت'], toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
      { id: 'knot', labelFa: 'گره دریایی', labelEn: 'Knots', aliases: ['knot', 'knots', 'گره'], toBase: (v) => v * 0.514444, fromBase: (v) => v / 0.514444 },
    ],
  },
  {
    id: 'data',
    labelFa: 'حجم داده',
    labelEn: 'Digital Storage',
    units: [
      { id: 'b', labelFa: 'بایت', labelEn: 'Bytes (B)', aliases: ['b', 'byte', 'bytes', 'بایت'], toBase: (v) => v, fromBase: (v) => v },
      { id: 'kb', labelFa: 'کیلوبایت', labelEn: 'Kilobytes (KB)', aliases: ['kb', 'kilobyte', 'کیلوبایت'], toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
      { id: 'mb', labelFa: 'مگابایت', labelEn: 'Megabytes (MB)', aliases: ['mb', 'megabyte', 'مگابایت', 'مگ'], toBase: (v) => v * 1024 ** 2, fromBase: (v) => v / 1024 ** 2 },
      { id: 'gb', labelFa: 'گیگابایت', labelEn: 'Gigabytes (GB)', aliases: ['gb', 'gigabyte', 'گیگابایت', 'گیگ'], toBase: (v) => v * 1024 ** 3, fromBase: (v) => v / 1024 ** 3 },
      { id: 'tb', labelFa: 'ترابایت', labelEn: 'Terabytes (TB)', aliases: ['tb', 'terabyte', 'ترابایت'], toBase: (v) => v * 1024 ** 4, fromBase: (v) => v / 1024 ** 4 },
    ],
  },
  {
    id: 'time',
    labelFa: 'زمان',
    labelEn: 'Time',
    units: [
      { id: 's', labelFa: 'ثانیه', labelEn: 'Seconds (s)', aliases: ['s', 'sec', 'second', 'seconds', 'ثانیه'], toBase: (v) => v, fromBase: (v) => v },
      { id: 'min', labelFa: 'دقیقه', labelEn: 'Minutes (min)', aliases: ['min', 'mins', 'minute', 'minutes', 'دقیقه'], toBase: (v) => v * 60, fromBase: (v) => v / 60 },
      { id: 'hr', labelFa: 'ساعت', labelEn: 'Hours (hr)', aliases: ['h', 'hr', 'hour', 'hours', 'ساعت'], toBase: (v) => v * 3600, fromBase: (v) => v / 3600 },
      { id: 'day', labelFa: 'روز', labelEn: 'Days', aliases: ['d', 'day', 'days', 'روز'], toBase: (v) => v * 86400, fromBase: (v) => v / 86400 },
    ],
  },
];

export function convertUnitValue(
  categoryId: UnitCategoryId,
  value: number,
  fromId: string,
  toId: string,
): number | null {
  const cat = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) return null;
  const from = cat.units.find((u) => u.id === fromId);
  const to = cat.units.find((u) => u.id === toId);
  if (!from || !to) return null;
  const base = from.toBase(value);
  return to.fromBase(base);
}

export function tryNaturalUnitConversion(
  rawText: string,
): { value: number; from: UnitDef; to: UnitDef; result: number } | null {
  const normalized = normalizeNumerals(rawText).toLowerCase().trim();
  const match = normalized.match(
    /(?:convert|تبدیل)?\s*(-?\d+(?:\.\d+)?)\s*([a-zA-Z\u0600-\u06FF/‌\s]+?)\s+(?:to|in|به)\s+([a-zA-Z\u0600-\u06FF/‌\s]+)$/i,
  );
  if (!match) return null;

  const value = Number(match[1]);
  const fromRaw = match[2].trim();
  const toRaw = match[3].trim();
  if (!Number.isFinite(value)) return null;

  for (const cat of UNIT_CATEGORIES) {
    const from = cat.units.find((u) => u.aliases.includes(fromRaw));
    const to = cat.units.find((u) => u.aliases.includes(toRaw));
    if (from && to) {
      const result = to.fromBase(from.toBase(value));
      return { value, from, to, result };
    }
  }
  return null;
}
