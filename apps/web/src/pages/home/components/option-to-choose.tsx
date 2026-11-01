import { Link } from '@router/router'
import '@styles/option-to-choose.css'

export type PropsOption = {
  href: string
  src: string
  text: string
  description?: string
  /** Número que aparece en la etiqueta, ej. "01" */
  index?: number
}

export default function OptionToChoose({ href, src, text, description, index }: PropsOption) {
  const slot = index !== undefined ? String(index).padStart(2, '0') : null

  return (
    <Link href={href} className="option group" aria-label={`Modo ${text}`}>
      <div className="frame">
        <div className="inner">
          {/* Barra superior estilo ventana retro */}
          <div className="titlebar font-silk">
            <span className="dots" aria-hidden="true">
              <i></i>
              <i></i>
              <i></i>
            </span>
            {slot && <span className="slot">SLOT {slot}</span>}
          </div>

          {/* La imagen muestra el estilo del modo, sin filtros */}
          <div className="screen">
            <img
              src={src}
              alt={`Ejemplo del modo ${text} de DottoSora`}
              width={480}
              height={480}
              className="art"
            />
            <span className="corner tl" aria-hidden="true"></span>
            <span className="corner tr" aria-hidden="true"></span>
            <span className="corner bl" aria-hidden="true"></span>
            <span className="corner br" aria-hidden="true"></span>
          </div>

          {/* Etiqueta tipo menú de videojuego */}
          <div className="label">
            <h2 className="font-silk title">
              <span className="cursor" aria-hidden="true">&gt;&gt;</span>
              {text}
              <span className="cursor" aria-hidden="true">&lt;&lt;</span>
            </h2>
            {description && <p className="font-victor desc">{description}</p>}
            <span className="font-silk start" aria-hidden="true">PRESS START</span>
          </div>
        </div>
      </div>
    </Link>
  )
}
