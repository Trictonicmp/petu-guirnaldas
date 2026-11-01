import { useEffect, useRef, useState } from 'react'
import { useGarlandStore } from '../store/garlandStore'
import { clearDraft, loadDraft, saveDraft, type GarlandDraft } from '../services/draftStorage'

// Autoguarda el trabajo por colección y ofrece retomar un borrador previo.
// Un link compartido (?g=) tiene prioridad y no pregunta.
export function useCollectionDraft(collectionSlug: string, hasSharedLink: boolean) {
  const [pendingDraft, setPendingDraft] = useState<GarlandDraft | undefined>()
  const [ready, setReady] = useState(false)
  const firstRun = useRef(true)
  const items = useGarlandStore((state) => state.items)
  const orderNumber = useGarlandStore((state) => state.orderNumber)

  useEffect(() => {
    const isFirst = firstRun.current
    firstRun.current = false
    setReady(false)
    setPendingDraft(undefined)

    if (isFirst && hasSharedLink) {
      setReady(true)
      return
    }
    // Cambiar de colección no arrastra la guirnalda de la anterior.
    if (!isFirst) useGarlandStore.getState().resetGarland()
    const draft = loadDraft(collectionSlug)
    if (draft) setPendingDraft(draft)
    else setReady(true)
    // hasSharedLink solo importa en la primera carga
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectionSlug])

  useEffect(() => {
    if (ready) saveDraft(collectionSlug, { items, orderNumber })
  }, [ready, collectionSlug, items, orderNumber])

  const continueDraft = () => {
    if (pendingDraft) useGarlandStore.getState().loadGarland(pendingDraft.items, pendingDraft.orderNumber)
    setPendingDraft(undefined)
    setReady(true)
  }

  const discardDraft = () => {
    clearDraft(collectionSlug)
    useGarlandStore.getState().resetGarland()
    setPendingDraft(undefined)
    setReady(true)
  }

  return { pendingDraft, continueDraft, discardDraft }
}
