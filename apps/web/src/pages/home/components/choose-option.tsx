import DottoSoraCanva from "@assets/img/dotto-sora-canva.webp";
import DottoSoraVectorial from "@assets/img/dotto-sora-vectorial.webp";
import DottoSoraPixelArt from "@assets/img/dotto-sora-pixel-art.webp";
import Brand from "@components/ui/brand";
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
  return (
    <main className="fixed inset-0 flex flex-col gap-8 items-center sm:justify-center ">
      <Brand size="text-4xl" sizeLogo="size-30" />

      <section className="relative flex flex-col sm:flex-row gap-8 justify-center">
        {options.map((option, i) => (
          <OptionToChoose key={option.href} {...option} index={i + 1} />
        ))}
      </section>
    </main>
  );
}
