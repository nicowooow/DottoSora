// Una función escrita ("1/x", "2x^2 - sin(x)") → algo que se puede calcular.
// Con su propio lector, y no con eval: lo escribe una IA.
import { ToolError } from "./app";

type Fn = (x: number) => number;

const FUNCTIONS: Record<string, Fn> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sen: Math.sin, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, sign: Math.sign, floor: Math.floor, ceil: Math.ceil, round: Math.round,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };
/** Los largos primero: "asin" no es "a" y "sin" */
const NAMES = [...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS), "x"].sort((a, b) => b.length - a.length);
const TOKEN = new RegExp(`\\s*(\\d+\\.?\\d*|\\.\\d+|${NAMES.join("|")}|[-+*/^()])`, "iy");
const MAX_LENGTH = 300;

/** El exponente de un negativo solo existe con raíz impar: x^(1/3) vale también para x < 0 */
function power(base: number, exponent: number) {
  const root = 1 / exponent;
  if (base < 0 && Math.abs(root - Math.round(root)) < 1e-9 && Math.round(root) % 2 !== 0) {
    return -((-base) ** exponent);
  }
  return base ** exponent;
}

export function compileFn(source: string): Fn {
  const wrong = (why: string) => new ToolError(`«${source.slice(0, 80)}» no es una función de x: ${why}. Ejemplos: "1/x", "2x^2 - 3", "sin(pi x)".`);
  if (source.length > MAX_LENGTH) throw wrong("es demasiado larga");
  const clean = source
    .replace(/^\s*(y|[a-z]\s*\(\s*x\s*\))\s*=/i, "")
    .replace(/\*\*/g, "^").replace(/[·×]/g, "*").replace(/[−–]/g, "-").replace(/π/g, "pi").replace(/²/g, "^2").replace(/³/g, "^3")
    .trim();

  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < clean.length) {
    const at = TOKEN.lastIndex;
    const match = TOKEN.exec(clean);
    if (!match) throw wrong(`no se entiende «${clean.slice(at, at + 10)}»`);
    if (/^[\d.]/.test(match[1]) && /^[\d.]/.test(tokens.at(-1) ?? "")) throw wrong(`hay dos números seguidos: «${match[1]}»`);
    tokens.push(match[1].toLowerCase());
  }

  let i = 0;
  const take = (token: string) => tokens[i] === token && ++i > 0;
  const sum = (): Fn => {
    let left = product();
    for (;;) {
      const a = left;
      if (take("+")) { const b = product(); left = (x) => a(x) + b(x); }
      else if (take("-")) { const b = product(); left = (x) => a(x) - b(x); }
      else return left;
    }
  };
  const product = (): Fn => {
    let left = signed();
    for (;;) {
      const a = left;
      if (take("/")) { const b = signed(); left = (x) => a(x) / b(x); }
      // Sin signo también se multiplica: 2x, 3(x+1)
      else if (take("*") || (tokens[i] !== undefined && !"+-)^".includes(tokens[i]))) {
        const b = signed();
        left = (x) => a(x) * b(x);
      } else return left;
    }
  };
  // El menos va después de la potencia: -x^2 = -(x^2)
  const signed = (): Fn => {
    if (take("-")) { const a = signed(); return (x) => -a(x); }
    if (take("+")) return signed();
    const base = atom();
    if (!take("^")) return base;
    const exponent = signed();
    return (x) => power(base(x), exponent(x));
  };
  const atom = (): Fn => {
    const token = tokens[i++];
    if (token === undefined) throw wrong("falta algo al final");
    if (token === "(") {
      const inside = sum();
      if (!take(")")) throw wrong("falta cerrar un paréntesis");
      return inside;
    }
    if (token === "x") return (x) => x;
    if (token in CONSTANTS) return () => CONSTANTS[token];
    if (token in FUNCTIONS) {
      if (tokens[i] !== "(") throw wrong(`«${token}» lleva paréntesis`);
      const inside = atom();
      return (x) => FUNCTIONS[token](inside(x));
    }
    const value = Number(token);
    if (Number.isNaN(value)) throw wrong(`sobra «${token}»`);
    return () => value;
  };

  const fn = sum();
  if (i < tokens.length) throw wrong(`sobra «${tokens[i]}»`);
  return fn;
}
