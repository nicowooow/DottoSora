import DottoSoraCanva from "@assets/img/dotto-sora-canva.webp";
import DottoSoraVectorial from "@assets/img/dotto-sora-vectorial.webp";
import DottoSoraPixelArt from "@assets/img/dotto-sora-pixel-art.webp";
import "@styles/home.css";
import Brand from "@components/ui/brand";
import McpButton from "@components/ux/mcp-button";
import RecentProjects from "@components/ux/recent-projects";
import { useProject } from "@/context/project-context";
import { isDesktop } from "@utils/desktop";
import type { Project } from "@/project/types";
import { navigate } from "@router/router";
import OptionToChoose, {
  type PropsOption,
} from "@pages/home/components/option-to-choose";

const options: PropsOption[] = [
  {
    href: "/canvas",
    src: DottoSoraCanva,
    text: "Canvas",
    description: "Pinta a mano alzada con pinceles y texturas.",
  },
  {
    href: "/vectorial",
    src: DottoSoraVectorial,
    text: "Vectorial",
    description: "Formas limpias y escalables sin perder calidad.",
  },
  {
    href: "/pixel-art",
    src: DottoSoraPixelArt,
    text: "Pixel Art",
    description: "Dibuja pixel a pixel sobre una cuadrícula.",
  },
];

export default function ChooseOption() {
  const { project, openProject, leave } = useProject();

  const openRecent = (p: Project) => {
    const go = () => navigate(`/${p.mode}`);
    // Si ya está abierto se retoma tal cual, con lo que no se haya guardado
    if (p.id === project?.id) return go();
    leave(() => {
      openProject(p);
      go();
    });
  };

  return (
    <main className="home min-h-dvh flex flex-col items-center sm:justify-center gap-8 px-5 py-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <Brand size="text-2xl sm:text-4xl" sizeLogo="size-20 sm:size-24" />
        <p className="text-lg text-muted">¿Qué quieres dibujar hoy?</p>
      </div>

      <div className="flex flex-col gap-8 w-full max-w-5xl">
        <section className="grid sm:grid-cols-3 gap-5 sm:gap-8">
          {options.map((option) => (
            <OptionToChoose key={option.href} {...option} />
          ))}
        </section>

        <RecentProjects
          listClassName="grid sm:grid-cols-3 gap-2 sm:gap-8"
          onOpen={openRecent}
        />

        {isDesktop && (
          <div className="flex justify-center">
            <McpButton />
          </div>
        )}
      </div>
    </main>
  );
}
