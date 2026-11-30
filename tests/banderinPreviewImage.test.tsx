import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import BanderinPreviewImage from '../src/components/garland/BanderinPreviewImage'
import type { DesignImports } from '../src/services/banderinPreview'

const imports: DesignImports = {
  sample: {
    template: { id: 'sample', version: 1, viewBox: '0 0 100 100', layers: [] },
    assets: {}, size: { widthMm: 10, heightMm: 10 }, issues: [],
  },
}

test('indica que se está preparando la vista previa cuando se solicita', () => {
  const markup = renderToStaticMarkup(<BanderinPreviewImage imports={imports} designId="sample" overrides={{}} showLoading />)
  expect(markup).toContain('Preparando vista previa...')
  expect(markup).toContain('aria-busy="true"')
})

test('avisa de un diseño ausente en lugar de cargar indefinidamente', () => {
  const markup = renderToStaticMarkup(<BanderinPreviewImage imports={imports} designId="missing" overrides={{}} showLoading />)
  expect(markup).toContain('El diseño de esta vista previa no está disponible')
  expect(markup).toContain('Contacte a Petu')
  expect(markup).not.toContain('aria-busy="true"')
})
