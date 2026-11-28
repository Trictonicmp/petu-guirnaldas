import { christmasDesigns } from '../domain/content/designs'
import type { LayeredSlot } from '../domain/garland/layered'
import { christmasText as copy } from '../config/collectionText'

/** Resumen legible de cada banderín para el mensaje del pedido. */
export function describeLayeredItem(slot: NonNullable<LayeredSlot>): string {
  const design = christmasDesigns.find(({ id }) => id === slot.designId)
  const details: string[] = [design?.name ?? slot.designId]
  const text = Object.values(slot.overrides).find((override) => override.kind === 'text')
  if (text?.kind === 'text' && text.text.trim()) details.push(copy.orderText(text.text.trim()))
  if (design?.textDefaults?.sizePt !== undefined) {
    for (const control of design.colorControls) {
      const selected = slot.overrides[control.layerId]
      if (selected?.kind === 'color' || selected?.kind === 'pattern') details.push(`${control.label}: ${selected.optionId}`)
    }
    if (text?.kind === 'text' && text.text.trim()) {
      details.push(copy.orderFont(text.fontId), copy.orderTextColor(text.colorId), copy.orderSize(text.sizePt ?? design.textDefaults.sizePt))
    }
  }
  if (Object.values(slot.overrides).some((override) => override.kind === 'photo')) details.push(copy.orderPhoto)
  return details.join(', ')
}

export function buildLayeredWhatsAppMessage(orderNumber: string, slots: LayeredSlot[]): string {
  const order = orderNumber.trim().replace(/^#/, '')
  const lines = slots.flatMap((slot, index) => slot ? [`${index + 1}. ${describeLayeredItem(slot)}`] : [])
  return [copy.orderMessage(order), copy.orderGreeting, '', ...lines].join('\n')
}
