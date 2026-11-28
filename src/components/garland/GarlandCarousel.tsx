import { useEffect, useRef, useState } from 'react'
import { AddRegular, ChevronLeftRegular, ChevronRightRegular, CopyRegular, DeleteRegular } from '@fluentui/react-icons'
import { christmasDesigns } from '../../domain/content/designs'
import { MAX_LAYERED_BANDERINES, type LayeredSlot } from '../../domain/garland/layered'
import type { DesignImports } from '../../services/banderinPreview'
import BanderinPreviewImage from './BanderinPreviewImage'
import { christmasText } from '../../config/collectionText'

const text = christmasText.carousel

type GarlandCarouselProps = {
  slots: LayeredSlot[]
  imports: DesignImports
  onSelectPosition: (index: number) => void
  onDuplicatePosition: (index: number) => number | undefined
  onRemovePosition: (index: number) => void
  scrollRequest?: { index: number; id: number } | null
  focusRequest?: { index: number; id: number; target: 'card' | 'delete' } | null
}

export default function GarlandCarousel({ slots, imports, onSelectPosition, onDuplicatePosition, onRemovePosition, scrollRequest, focusRequest }: GarlandCarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [duplicateNotice, setDuplicateNotice] = useState('')
  const [handledRequest, setHandledRequest] = useState(scrollRequest?.id)

  useEffect(() => {
    if (!focusRequest) return
    const frame = requestAnimationFrame(() => {
      const card = viewportRef.current?.querySelectorAll<HTMLElement>('.garland-slot-wrap')[focusRequest.index]
      card?.querySelector<HTMLButtonElement>(focusRequest.target === 'card' ? '.garland-slot-card' : '.garland-slot-delete')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [focusRequest])

  const goToPosition = (index: number) => {
    const viewport = viewportRef.current
    const card = viewport?.querySelectorAll<HTMLButtonElement>('.garland-slot-card')[index]
    if (!viewport || !card) return
    const targetLeft = viewport.scrollLeft + card.getBoundingClientRect().left - viewport.getBoundingClientRect().left
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    viewport.scrollTo({ left: targetLeft, behavior: reduceMotion ? 'instant' : 'smooth' })
    setActiveIndex(index)
  }

  if (scrollRequest && scrollRequest.id !== handledRequest) {
    setHandledRequest(scrollRequest.id)
    queueMicrotask(() => goToPosition(scrollRequest.index))
  }

  const handleScroll = () => {
    const viewport = viewportRef.current
    const cards = viewport?.querySelectorAll<HTMLButtonElement>('.garland-slot-card')
    if (!viewport || !cards?.length) return
    const viewportLeft = viewport.getBoundingClientRect().left
    let closestIndex = 0
    let closestDistance = Number.POSITIVE_INFINITY
    cards.forEach((card, index) => {
      const distance = Math.abs(card.getBoundingClientRect().left - viewportLeft)
      if (distance < closestDistance) {
        closestDistance = distance
        closestIndex = index
      }
    })
    setActiveIndex(closestIndex)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const targets: Record<string, number> = {
      ArrowRight: Math.min(activeIndex + 1, MAX_LAYERED_BANDERINES - 1),
      ArrowLeft: Math.max(activeIndex - 1, 0),
      Home: 0,
      End: MAX_LAYERED_BANDERINES - 1,
    }
    const target = targets[event.key]
    if (target === undefined) return
    event.preventDefault()
    event.stopPropagation()
    goToPosition(target)
  }

  return (
    <div className="garland-carousel-shell">
      <div
        className="garland-carousel"
        ref={viewportRef}
        role="region"
        aria-roledescription="carrusel"
        aria-label={text.positions}
        tabIndex={0}
        onScroll={handleScroll}
        onKeyDownCapture={handleKeyDown}
      >
        <div className="garland-carousel-track">
          {Array.from({ length: MAX_LAYERED_BANDERINES }, (_, index) => {
            const item = slots[index] ?? null
            const design = item ? christmasDesigns.find(({ id }) => id === item.designId) : undefined
            return (
              <div className="garland-slot-wrap" key={index}>
                <button
                  type="button"
                  className={`garland-slot-card ${item ? 'is-configured' : 'is-empty'}`}
                  onClick={() => onSelectPosition(index)}
                  onFocus={() => setActiveIndex(index)}
                  onKeyDown={handleKeyDown}
                  aria-label={item ? text.editPosition(index + 1, design?.name ?? item.designId) : text.addPosition(index + 1)}
                  aria-current={activeIndex === index ? 'step' : undefined}
                  aria-roledescription="diapositiva"
                  aria-posinset={index + 1}
                  aria-setsize={MAX_LAYERED_BANDERINES}
                >
                  <span className="garland-slot-number">{String(index + 1).padStart(2, '0')}</span>
                  {item
                    ? <BanderinPreviewImage imports={imports} designId={item.designId} overrides={item.overrides} className="garland-slot-art" />
                    : <span className="garland-slot-add"><AddRegular /><span>{text.add}</span></span>}
                </button>
                {item && (<>
                  <button
                    type="button"
                    className="garland-slot-duplicate"
                    aria-label={text.duplicatePosition(index + 1)}
                    title={text.duplicate}
                    disabled={!slots.some((slot) => slot === null)}
                    onClick={() => {
                      const duplicatedIndex = onDuplicatePosition(index)
                      if (duplicatedIndex === undefined) {
                        setDuplicateNotice(text.noSpace)
                        return
                      }
                      setDuplicateNotice(text.duplicated(duplicatedIndex + 1))
                      goToPosition(duplicatedIndex)
                    }}
                  >
                    <CopyRegular />
                  </button>
                  <button
                    type="button"
                    className="garland-slot-delete"
                    aria-label={text.removePosition(index + 1)}
                    title={text.remove}
                    onClick={() => onRemovePosition(index)}
                  >
                    <DeleteRegular />
                  </button>
                </>)}
              </div>
            )
          })}
        </div>
      </div>
      <div className="garland-carousel-controls" aria-label={text.controls}>
        <button type="button" className="carousel-arrow" onClick={() => goToPosition(Math.max(activeIndex - 1, 0))} disabled={activeIndex === 0} aria-label={text.previous} title={text.previous}>
          <ChevronLeftRegular />
        </button>
        <span className="carousel-position" aria-live="polite">{String(activeIndex + 1).padStart(2, '0')} / {MAX_LAYERED_BANDERINES}</span>
        <button type="button" className="carousel-arrow" onClick={() => goToPosition(Math.min(activeIndex + 1, MAX_LAYERED_BANDERINES - 1))} disabled={activeIndex === MAX_LAYERED_BANDERINES - 1} aria-label={text.next} title={text.next}>
          <ChevronRightRegular />
        </button>
      </div>
      <p className="garland-duplicate-notice" aria-live="polite">{duplicateNotice}</p>
    </div>
  )
}
