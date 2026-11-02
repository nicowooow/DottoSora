import "@styles/color-pill.css";
import type { Dispatch, SetStateAction } from "react";
export default function ColorPill({
  name,
  color,
  checked,
  checkedOption,
}: {
  name: string;
  color: string;
  /** Si es el color elegido ahora mismo (viene del contexto) */
  checked: boolean;
  checkedOption: Dispatch<SetStateAction<string>>;
}) {
  return (
    <label
      htmlFor={name}
      className="flex flex-col text-center items-center gap-2 m-2 "
    >
      {/* onChange en el input, no onClick en el label: al pulsar un label
          el navegador también "clica" su input, y el onClick saltaba 2 veces.
          checked={...} hace que salga marcado el color actual al abrir. */}
      <input
        type="radio"
        name="color-paper"
        className="color-pill"
        id={name}
        checked={checked}
        onChange={() => checkedOption(color)}
        style={{ backgroundColor: color }}
      />

      {name}
    </label>
  );
}
