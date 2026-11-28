import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
} from '@fluentui/react-components'
import { christmasText } from '../../config/collectionText'

const text = christmasText.helpDialog

type HelpDialogProps = {
  open: boolean
  onClose: () => void
  onReplayTutorial?: () => void
}

export default function HelpDialog({ open, onClose, onReplayTutorial }: HelpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(_, data) => { if (!data.open) onClose() }}>
      <DialogSurface className="help-surface">
        <DialogBody>
          <DialogTitle>{text.title}</DialogTitle>
          <DialogContent>
            <div className="help-topics">
              {text.topics.map((topic) => (
                <section key={topic.id} className="help-topic">
                  <h2>{topic.title}</h2>
                  <p>{topic.description}</p>
                </section>
              ))}
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>{text.close}</Button>
            {onReplayTutorial && <Button appearance="primary" onClick={onReplayTutorial}>{text.replay}</Button>}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
