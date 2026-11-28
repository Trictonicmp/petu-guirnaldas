import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import PrivacyNotice from '../src/components/PrivacyNotice'

function renderWithNoticeState(value: string | null) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => value },
  })
  try {
    return renderToStaticMarkup(<PrivacyNotice />)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
}

test('muestra el aviso informativo cuando todavía no se ha cerrado', () => {
  const markup = renderWithNoticeState(null)
  expect(markup).toContain('Cookies y uso de tus datos')
  expect(markup).toContain('Entendido')
})

test('no vuelve a mostrar el aviso después de cerrarlo', () => {
  expect(renderWithNoticeState('dismissed')).toBe('')
})
