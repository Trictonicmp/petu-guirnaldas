import { useEffect, useState } from 'react'
import { Button, Spinner } from '@fluentui/react-components'
import { christmasText } from '../../config/collectionText'
import { getBanderinPreviewUrl, type DesignImports } from '../../services/banderinPreview'
import type { Overrides } from '../../domain/template/types'

type Props = {
  imports: DesignImports
  designId: string
  overrides: Overrides
  className?: string
  showLoading?: boolean
}

/** Imagen cacheada de un banderín; conserva la anterior mientras se genera la nueva para evitar parpadeos. */
export default function BanderinPreviewImage({ imports, designId, overrides, className, showLoading = false }: Props) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  const [loadedUrl, setLoadedUrl] = useState('')
  const [attempt, setAttempt] = useState(0)
  const imported = imports[designId]
  useEffect(() => {
    if (!imported) return
    let cancelled = false
    void getBanderinPreviewUrl(designId, imported, overrides).then((next) => {
      if (!cancelled) {
        setUrl(next)
        setError(false)
      }
    }).catch((reason: unknown) => {
      if (!cancelled) {
        console.error('No se pudo generar la vista previa:', reason)
        setUrl('')
        setError(true)
      }
    })
    return () => { cancelled = true }
  }, [imported, designId, overrides, attempt])

  if (showLoading && (error || !imported)) {
    return (
      <div className={`${className ?? ''} order-preview-error`} role="alert">
        <p>{imported ? christmasText.previewError : christmasText.previewUnavailable}</p>
        {imported && <Button size="small" onClick={() => {
          setLoadedUrl('')
          setError(false)
          setAttempt((value) => value + 1)
        }}>{christmasText.retry}</Button>}
      </div>
    )
  }

  if (showLoading && !error && imported) {
    const loading = !url || loadedUrl !== url
    return (
      <div className={`${className ?? ''} order-preview-container`} aria-busy={loading}>
        {loading && <Spinner size="small" label={christmasText.loadingPreview} />}
        {url && <img key={attempt} src={url} alt="" draggable={false} hidden={loading}
          onLoad={() => setLoadedUrl(url)} onError={() => {
            console.error('No se pudo mostrar la imagen de vista previa.')
            setError(true)
          }} />}
      </div>
    )
  }

  return error || !imported
    ? <span className={className} role="img" aria-label="No se pudo generar la vista previa">Vista previa no disponible</span>
    : url
    ? <img className={className} src={url} alt="" draggable={false} />
    : <span className={`${className ?? ''} banderin-preview-placeholder`} aria-hidden="true" />
}
