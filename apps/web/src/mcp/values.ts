// Comprobar lo que manda la IA: un número o un color roto estropearía el dibujo.
import { ToolError } from "./app";

export type Args = Record<string, unknown>;

const HEX = /^#[0-9a-f]{6}$/i;

export function num(args: Args, name: string, min = -1e6, max = 1e6): number {
  const value = args[name];
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new ToolError(`«${name}» tiene que ser un número entre ${min} y ${max}.`);
  }
  return value;
}
export const optionalNum = (args: Args, name: string, min?: number, max?: number) =>
  args[name] == null ? undefined : num(args, name, min, max);

export function color(value: unknown, name: string): string {
  if (typeof value !== "string" || !HEX.test(value)) {
    throw new ToolError(`«${name}» tiene que ser un color como "#5FE6F0".`);
  }
  return value.toUpperCase();
}
/** Sin valor o null = ninguno */
export const optionalColor = (args: Args, name: string) =>
  args[name] == null ? null : color(args[name], name);

export function text(args: Args, name: string): string {
  const value = args[name];
  if (typeof value !== "string" || !value.trim()) throw new ToolError(`Falta «${name}».`);
  return value;
}

export function oneOf<T extends string>(args: Args, name: string, options: readonly T[], fallback?: T): T {
  const value = args[name] ?? fallback;
  if (!options.includes(value as T)) {
    throw new ToolError(`«${name}» tiene que ser uno de: ${options.join(", ")}.`);
  }
  return value as T;
}

export function list(args: Args, name: string, max: number): unknown[] {
  const value = args[name];
  if (!Array.isArray(value) || value.length === 0) throw new ToolError(`«${name}» tiene que ser una lista con algo.`);
  if (value.length > max) throw new ToolError(`«${name}» admite ${max} como mucho por llamada.`);
  return value;
}

export function object(value: unknown, name: string): Args {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ToolError(`«${name}» tiene que ser un objeto.`);
  }
  return value as Args;
}
