import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { loadSettings } from "@/settings/user-settings";
type IColorContext = {
  colorPage: string;
  setColorpage: Dispatch<SetStateAction<string>>;
  listColors: IColors[];
};
type IColors = {
  name: string;
  color: string;
};

const ColorContext = createContext<IColorContext | undefined>(undefined);

export const ColorProvider = ({ children }: { children: ReactNode }) => {
  // Empieza con el color guardado en Ajustes (o el de por defecto)
  const [colorPage, setColorpage] = useState<string>(() => loadSettings().colorPage);
  const colors: IColors[] = [
    { name: "abism", color: "#050B1A" },
    { name: "night", color: "#0B1630" },
    { name: "plane", color: "#1B3A6B" },
    { name: "coal", color: "#1A1B1F" },
    { name: "board", color: "#3A3F47" },
    { name: "white", color: "#FFFFFF" },
    { name: "ice", color: "#EAFDFF" },
    { name: "sketck", color: "#F5F0E6" },
    { name: "lightGray", color: "#D9DCE1" },
    { name: "Kraft", color: "#C9A87C" },
  ];

  // Sin este "return" el Provider no pinta nada (ni los hijos)
  return (
    <ColorContext.Provider
      value={{
        colorPage: colorPage,
        setColorpage: setColorpage,
        listColors: colors,
      }}
    >
      {children}
    </ColorContext.Provider>
  );
};

export const useColor = () => {
  const context = useContext(ColorContext);

  // Control de errores si intentas usar el hook fuera del Provider
  if (!context) {
    throw new Error("useColor debe ser utilizado dentro de un ColorProvider");
  }

  return context;
};
