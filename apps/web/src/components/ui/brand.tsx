type BrandProps = {
  size?: string
  sizeLogo?: string
}

export default function Brand({ size = 'text-2xl', sizeLogo = 'size-15' }: BrandProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center">
      <img src="/favicon.svg" alt="logo DottoSora" className={sizeLogo} />
      <h1 className={`flex flex-row font-mono px-2 py-1 gap-1 ${size}`}>
        <span className="text-(--color-ice)">Dotto</span>
        <span className="text-(--color-glow)">Sora ドット空</span>
      </h1>
    </div>
  )
}
