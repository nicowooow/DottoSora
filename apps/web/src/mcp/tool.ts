// Cómo es una herramienta del MCP, y las piezas con que se describe lo que recibe.
import type { Args } from "./values";

export type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; openWorldHint: false };
  run: (args: Args) => Promise<string | Content[]>;
};

export const LOOK = { readOnlyHint: true, openWorldHint: false } as const;
export const ADD = { destructiveHint: false, openWorldHint: false } as const;
export const CHANGE = { destructiveHint: true, openWorldHint: false } as const;

export const schema = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object", properties, required, additionalProperties: false,
});
export const number = (description?: string) => ({ type: "number", ...(description && { description }) });
export const string = (description?: string) => ({ type: "string", ...(description && { description }) });
export const hex = (description: string) => string(`${description}. Formato #RRGGBB`);
/** La misma propiedad, que también se puede quitar */
export const orNull = (property: { type: string }) => ({ ...property, type: [property.type, "null"] });

export const DRAWING = {
  drawingId: string("Id del dibujo en el que crees que estás. Si el abierto es otro, da error y no se toca nada"),
};
export const FOLDER = string("Carpeta: su nombre, su ruta («Clases / Mates») o su id. Tiene que ser del mismo modo");

export const round = (n: number) => Math.round(n * 10) / 10;
export const json = (value: unknown) => JSON.stringify(value);
