import { Link } from '@router/router'
import '@styles/option-to-choose.css'

export type PropsOption = {
  href: string
  src: string
  text: string
  description?: string
}

export default function OptionToChoose({ href, src, text, description }: PropsOption) {
  return (
    <Link href={href} className="option">
      <div className="frame">
        <div className="inner">
          {/* La imagen muestra el estilo del modo, sin filtros */}
          <div className="screen">
            <img src={src} alt="" width={480} height={480} className="art" />
            <span className="corner tl" aria-hidden="true"></span>
            <span className="corner tr" aria-hidden="true"></span>
            <span className="corner bl" aria-hidden="true"></span>
            <span className="corner br" aria-hidden="true"></span>
          </div>

          <div className="label">
            <h2 className="font-silk title">{text}</h2>
            {description && <p className="font-victor desc">{description}</p>}
          </div>
        </div>
      </div>
    </Link>
  )
}
