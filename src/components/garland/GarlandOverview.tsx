import { countConfigured, MAX_LAYERED_BANDERINES, type LayeredSlot } from '../../domain/garland/layered'
import type { DesignImports } from '../../services/banderinPreview'
import BanderinPreviewImage from './BanderinPreviewImage'

type GarlandOverviewProps = {
  slots: LayeredSlot[]
  imports: DesignImports
  onSelectPosition: (index: number) => void
}

export default function GarlandOverview({ slots, imports, onSelectPosition }: GarlandOverviewProps) {
  return (
    <section className="garland-overview" aria-label="Vista completa de la guirnalda">
      <div className="garland-overview-heading">
        <h3>Vista completa</h3>
        <span>{countConfigured(slots)} / {MAX_LAYERED_BANDERINES}</span>
      </div>
      <div className="garland-overview-viewport">
        <div className="garland-overview-string">
          {Array.from({ length: MAX_LAYERED_BANDERINES }, (_, index) => {
            const item = slots[index] ?? null
            return (
              <button
                type="button"
                className="garland-overview-position"
                key={index}
                onClick={() => onSelectPosition(index)}
                aria-label={`Ir a la posición ${index + 1}`}
              >
                <span className="garland-overview-knot" aria-hidden="true" />
                {item
                  ? <BanderinPreviewImage imports={imports} designId={item.designId} overrides={item.overrides} className="garland-overview-flag" />
                  : <span className="garland-overview-empty" aria-hidden="true">+</span>}
                <span className="garland-overview-index">{String(index + 1).padStart(2, '0')}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
