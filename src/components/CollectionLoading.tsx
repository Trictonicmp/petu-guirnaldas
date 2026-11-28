import { useState } from 'react'
import { Spinner } from '@fluentui/react-components'
import { christmasText } from '../config/collectionText'

type Props = {
  onAnimationReady?: () => void
  fading?: boolean
  onFadeEnd?: () => void
}

export default function CollectionLoading({ onAnimationReady, fading = false, onFadeEnd }: Props) {
  const [animationError, setAnimationError] = useState(false)

  return (
    <main
      className={`collection-loading${fading ? ' is-fading' : ''}`}
      role="status"
      aria-live="polite"
      onTransitionEnd={(event) => {
        if (fading && event.target === event.currentTarget && event.propertyName === 'opacity') onFadeEnd?.()
      }}
    >
      {animationError ? (
        <Spinner label={christmasText.loading} />
      ) : (
        <>
          <div className="collection-loading-art">
            <img
              src="/assets/animations/loading.gif"
              alt=""
              onLoad={onAnimationReady}
              onError={() => {
                console.error('No se pudo cargar la animación de inicio.')
                setAnimationError(true)
                onAnimationReady?.()
              }}
            />
          </div>
          <p>{christmasText.loading}</p>
        </>
      )}
    </main>
  )
}
