import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle } from '@fluentui/react-components'
import { getConfiguredCount } from '../domain/garland/rules'
import { MAX_BANDERINES } from '../domain/garland/types'
import type { GarlandDraft } from '../services/draftStorage'

type Props = { draft: GarlandDraft | undefined; onContinue: () => void; onDiscard: () => void }

export default function DraftDialog({ draft, onContinue, onDiscard }: Props) {
  const count = draft ? getConfiguredCount(draft.items) : 0

  return (
    <Dialog open={Boolean(draft)} modalType="alert">
      <DialogSurface>
        <DialogBody>
          <DialogTitle>Tienes una guirnalda en progreso</DialogTitle>
          <DialogContent>
            Guardamos tu avance: {count} de {MAX_BANDERINES} banderines. ¿Quieres continuar donde lo dejaste?
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onDiscard}>
              Empezar de nuevo
            </Button>
            <Button appearance="primary" onClick={onContinue}>
              Continuar
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
