import { expect, spyOn, test } from 'bun:test'
import { embedFonts } from '../src/services/fontEmbed'

test('incrusta fuentes OTF y TTF con su MIME y formato CSS correctos', async () => {
  const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response(new Uint8Array([1, 2, 3])),
  )
  try {
    const svg = await embedFonts(
      '<svg><text font-family="Thick">Navidad</text><text font-family="Normal">Frase</text></svg>',
      [
        { family: 'Thick', url: '/test-fonts/thick.otf' },
        { family: 'Normal', url: '/test-fonts/normal.ttf' },
      ],
    )
    expect(svg).toContain('data:font/otf;base64,AQID')
    expect(svg).toContain("format('opentype')")
    expect(svg).toContain('data:font/ttf;base64,AQID')
    expect(svg).toContain("format('truetype')")
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  } finally {
    fetchSpy.mockRestore()
  }
})
