import { useEffect, useState } from 'react'
import { getBanderinPreviewUrl, type DesignImports } from '../../services/banderinPreview'
import type { Overrides } from '../../domain/template/types'

type Props = {
  imports: DesignImports
  designId: string
  overrides: Overrides
  className?: string
}

/** Imagen cacheada de un banderín; conserva la anterior mientras se genera la nueva para evitar parpadeos. */
export default function BanderinPreviewImage({ imports, designId, overrides, className }: Props) {
  const [url, setUrl] = useState('')
  const imported = imports[designId]
  useEffect(() => {
    if (!imported) return
    let cancelled = false
    void getBanderinPreviewUrl(designId, imported, overrides).then((next) => {
      if (!cancelled) setUrl(next)
    })
    return () => { cancelled = true }
  }, [imported, designId, overrides])

  return url
    ? <img className={className} src={url} alt="" draggable={false} />
    : <span className={`${className ?? ''} banderin-preview-placeholder`} aria-hidden="true" />
}
