import { useRef, useState } from 'react'
import { AddRegular, CopyRegular } from '@fluentui/react-icons'
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { colors } from '../../domain/colors/colors'
import { getDesign } from '../../domain/designs/designs'
import { MAX_BANDERINES } from '../../domain/garland/types'
import type { GarlandSlot } from '../../domain/garland/types'
import BanderinRenderer from '../banderin/BanderinRenderer'
import { dayOfTheDeadText } from '../../../config/collectionText'

const text = dayOfTheDeadText.carousel

type GarlandCarouselProps = {
  items: GarlandSlot[]
  onSelectPosition: (index: number) => void
  onDuplicatePosition: (index: number) => number | undefined
}

export default function GarlandCarousel({ items, onSelectPosition, onDuplicatePosition }: GarlandCarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [duplicateNotice, setDuplicateNotice] = useState('')

  const goToPosition = (index: number) => {
    const viewport = viewportRef.current
    const card = viewport?.querySelectorAll<HTMLButtonElement>('.garland-slot-card')[index]
    if (!viewport || !card) return
    const targetLeft = viewport.scrollLeft + card.getBoundingClientRect().left - viewport.getBoundingClientRect().left
    viewport.scrollTo({ left: targetLeft, behavior: 'instant' })
    setActiveIndex(index)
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
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      event.stopPropagation()
      goToPosition(Math.min(activeIndex + 1, MAX_BANDERINES - 1))
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      event.stopPropagation()
      goToPosition(Math.max(activeIndex - 1, 0))
    } else if (event.key === 'Home') {
      event.preventDefault()
      event.stopPropagation()
      goToPosition(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      event.stopPropagation()
      goToPosition(MAX_BANDERINES - 1)
    }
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
        {Array.from({ length: MAX_BANDERINES }, (_, index) => {
          const item = items[index] ?? null
          const design = item ? getDesign(item.designId) : undefined
          const color = item ? colors.find((candidate) => candidate.id === item.colorId) : undefined
          const position = String(index + 1).padStart(2, '0')

          return (
            <div className="garland-slot-wrap" key={index}>
              <button
                type="button"
                className={`garland-slot-card ${item ? 'is-configured' : 'is-empty'}`}
                onClick={() => onSelectPosition(index)}
                onFocus={() => setActiveIndex(index)}
                onKeyDown={handleKeyDown}
                aria-label={item
                  ? text.editPosition(index + 1, `${design?.name ?? item.designId}${item.customization?.name ? ` ${item.customization.name}` : ''}`)
                  : text.addPosition(index + 1)}
                aria-current={activeIndex === index ? 'step' : undefined}
                aria-roledescription="diapositiva"
                aria-posinset={index + 1}
                aria-setsize={MAX_BANDERINES}
              >
                <span className="garland-slot-number">{position}</span>
                {item && color
                  ? <BanderinRenderer item={item} color={color.value} index={index} className="garland-slot-art" />
                  : <span className="garland-slot-add"><AddRegular /><span>{text.add}</span></span>}
              </button>
              {item && (
                <button
                  type="button"
                  className="garland-slot-duplicate"
                  aria-label={text.duplicatePosition(index + 1)}
                  title={text.duplicate}
                  disabled={!items.some((slot) => slot === null)}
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
              )}
            </div>
          )
        })}
      </div>
      </div>
      <div className="garland-carousel-controls" aria-label={text.controls}>
        <button type="button" className="carousel-arrow" onClick={() => goToPosition(Math.max(activeIndex - 1, 0))} disabled={activeIndex === 0} aria-label={text.previous} title={text.previous}>
          <ChevronLeftRegular />
        </button>
        <span className="carousel-position" aria-live="polite">{String(activeIndex + 1).padStart(2, '0')} / {MAX_BANDERINES}</span>
        <button type="button" className="carousel-arrow" onClick={() => goToPosition(Math.min(activeIndex + 1, MAX_BANDERINES - 1))} disabled={activeIndex === MAX_BANDERINES - 1} aria-label={text.next} title={text.next}>
          <ChevronRightRegular />
        </button>
      </div>
      <p className="garland-duplicate-notice" aria-live="polite">{duplicateNotice}</p>
    </div>
  )
}