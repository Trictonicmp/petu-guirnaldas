// Generado por bun run backend:catalog. No editar manualmente.
import type { Palettes, Template } from '../../../src/domain/template/types'

export const orderCatalog: { templates: Template[]; palettes: Palettes } = {
  "templates": [
    {
      "id": "navidad-marco-huesito-foto",
      "version": 1,
      "viewBox": "0 0 1054.05 1378.37",
      "layers": [
        {
          "id": "pattern-fondo",
          "kind": "pattern",
          "z": 0,
          "paletteId": "mascota-mini"
        },
        {
          "id": "photo-foto",
          "kind": "photo",
          "z": 1,
          "area": {
            "x": 268.27,
            "y": 184.68,
            "width": 516.47,
            "height": 803.05
          }
        },
        {
          "id": "color-marco",
          "kind": "color",
          "z": 2,
          "paletteId": "marco-huesito"
        },
        {
          "id": "color-hueso",
          "kind": "color",
          "z": 3,
          "paletteId": "hueso"
        },
        {
          "id": "text-nombre",
          "kind": "text",
          "z": 4,
          "area": {
            "x": 209.05,
            "y": 886.71,
            "width": 635.96,
            "height": 291.78999999999996
          },
          "maxLength": 20,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-huesito",
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 5
        }
      ],
      "unitsPerMm": 10.581896378633212
    },
    {
      "id": "instantanea-con-nombre",
      "version": 1,
      "viewBox": "0 0 2170.36 2838.16",
      "layers": [
        {
          "id": "fixed-capa-x0020-1",
          "kind": "fixed",
          "z": 0
        },
        {
          "id": "pattern-patron-mascota",
          "kind": "pattern",
          "z": 1,
          "paletteId": "mascota-mini"
        },
        {
          "id": "photo-area-foto",
          "kind": "photo",
          "z": 2,
          "area": {
            "x": 379.65,
            "y": 466.13,
            "width": 1411.06,
            "height": 1411.06
          }
        },
        {
          "id": "color-marco-instantanea",
          "kind": "color",
          "z": 3,
          "paletteId": "hueso"
        },
        {
          "id": "color-estrella",
          "kind": "color",
          "z": 4,
          "paletteId": "estrella-instantanea"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 5,
          "area": {
            "x": 43.84,
            "y": 1992.94,
            "width": 2082.68,
            "height": 716.8499999999999
          },
          "maxLength": 20,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-huesito",
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 6
        }
      ],
      "unitsPerMm": 21.832015917627487
    },
    {
      "id": "liston-frase",
      "version": 1,
      "viewBox": "0 0 2101.3 3069.15",
      "layers": [
        {
          "id": "pattern-patron-mascota",
          "kind": "pattern",
          "z": 0,
          "paletteId": "mascota-mini"
        },
        {
          "id": "fixed-base-marco-texto",
          "kind": "fixed",
          "z": 1
        },
        {
          "id": "text-area-texto-impresion",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 494.86,
            "y": 712.13,
            "width": 1111.58,
            "height": 1464.15
          },
          "maxLength": 2000,
          "fontIds": [
            "emilys-candy",
            "normal",
            "jolly-scriptble"
          ],
          "colorPaletteId": "texto-frase",
          "printed": {
            "maxWords": 30,
            "sizesPt": [
              8,
              10,
              12,
              14,
              16
            ],
            "defaultSizePt": 16
          }
        },
        {
          "id": "color-marco-figura",
          "kind": "color",
          "z": 3,
          "paletteId": "estrella-instantanea",
          "optionIds": [
            "rojo-navidad",
            "verde-pino",
            "plateado",
            "dorado",
            "rojo-metalico",
            "verde-metalico"
          ]
        },
        {
          "id": "color-estrella",
          "kind": "color",
          "z": 4,
          "paletteId": "estrella-instantanea",
          "optionIds": [
            "rojo-navidad",
            "verde-pino",
            "plateado",
            "dorado",
            "rojo-metalico",
            "verde-metalico"
          ]
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 5
        }
      ],
      "unitsPerMm": 23.608839073847705
    },
    {
      "id": "marco-vintage",
      "version": 1,
      "viewBox": "0 0 1355.44 1769.37",
      "layers": [
        {
          "id": "color-base-color",
          "kind": "color",
          "z": 0,
          "paletteId": "estrella-instantanea",
          "optionIds": [
            "verde-pino",
            "rosa",
            "rojo-navidad",
            "dorado",
            "plateado",
            "rojo-metalico",
            "verde-metalico"
          ]
        },
        {
          "id": "mask-area-foto",
          "kind": "mask",
          "z": 1.5
        },
        {
          "id": "photo-area-foto",
          "kind": "photo",
          "z": 1,
          "area": {
            "x": 177.58000000000004,
            "y": 308.77,
            "width": 1000.2800000000001,
            "height": 1270.53
          },
          "maskLayerId": "mask-area-foto"
        },
        {
          "id": "color-marco-foto",
          "kind": "color",
          "z": 2,
          "paletteId": "marco-vintage"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 13.610543491904105
    },
    {
      "id": "ballerina-christmas",
      "version": 1,
      "viewBox": "0 0 1448.35 1985.37",
      "layers": [
        {
          "id": "color-color-base",
          "kind": "color",
          "z": 0,
          "paletteId": "marco-vintage",
          "optionIds": [
            "rosa",
            "blanco-glitter"
          ]
        },
        {
          "id": "mask-area-foto",
          "kind": "mask",
          "z": 1.5
        },
        {
          "id": "photo-area-foto",
          "kind": "photo",
          "z": 1,
          "area": {
            "x": 154.76999999999992,
            "y": 294.44,
            "width": 1138.6799999999998,
            "height": 1522.96
          },
          "maskLayerId": "mask-area-foto"
        },
        {
          "id": "color-marco",
          "kind": "color",
          "z": 2,
          "paletteId": "marco-huesito",
          "optionIds": [
            "dorado",
            "plateado",
            "rojo-metalico"
          ]
        },
        {
          "id": "color-mono",
          "kind": "color",
          "z": 3,
          "paletteId": "texto-frase",
          "optionIds": [
            "rojo-navidad",
            "verde-pino",
            "verde-heno",
            "rosa"
          ]
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 4
        }
      ],
      "unitsPerMm": 15.100254807351462
    },
    {
      "id": "foquito-cute",
      "version": 1,
      "viewBox": "0 0 2267.12 3604.69",
      "layers": [
        {
          "id": "color-base",
          "kind": "color",
          "z": 0,
          "paletteId": "marco-vintage",
          "optionIds": [
            "plateado",
            "dorado",
            "rosa",
            "blanco-glitter"
          ]
        },
        {
          "id": "color-color-foco",
          "kind": "color",
          "z": 1,
          "paletteId": "foquito-cute"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 156.52,
            "y": 867.39,
            "width": 1951.48,
            "height": 2679.47
          },
          "maxLength": 20,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-foquito",
          "fitMode": "glyph-bounds",
          "rotation": -90
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 27.69661171210242
    },
    {
      "id": "pinito-caramelo",
      "version": 1,
      "viewBox": "0 0 1021.29 1369.88",
      "layers": [
        {
          "id": "pattern-base-patron",
          "kind": "pattern",
          "z": 0,
          "paletteId": "rayas"
        },
        {
          "id": "color-color-base",
          "kind": "color",
          "z": 1,
          "paletteId": "base-pinito"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 40.97,
            "y": 535.63,
            "width": 939.34,
            "height": 511.48000000000013
          },
          "maxLength": 20,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-huesito",
          "colorOptionIds": [
            "dorado",
            "plateado",
            "rojo-metalico",
            "verde-metalico"
          ],
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 10.537540549241017
    },
    {
      "id": "baston-cute",
      "version": 1,
      "viewBox": "0 0 2210.08 3087.4",
      "layers": [
        {
          "id": "color-base-color",
          "kind": "color",
          "z": 0,
          "paletteId": "hueso"
        },
        {
          "id": "color-color-baston",
          "kind": "color",
          "z": 1,
          "paletteId": "baston-cute"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 129.86793872584929,
            "y": 1173.4157241072794,
            "width": 1950.350779028301,
            "height": 1425.9479816554408
          },
          "maxLength": 12,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-huesito",
          "fitMode": "glyph-bounds",
          "guideRotation": -59.99997066284183
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 23.18898972061951
    },
    {
      "id": "huellita-cute",
      "version": 1,
      "viewBox": "0 0 3646.77 5118.78",
      "layers": [
        {
          "id": "pattern-patron-mascota",
          "kind": "pattern",
          "z": 0,
          "paletteId": "patrones-huellita"
        },
        {
          "id": "fixed-capa-x0020-1",
          "kind": "fixed",
          "z": 1
        },
        {
          "id": "color-marco",
          "kind": "color",
          "z": 2,
          "paletteId": "colores-huellita"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 3,
          "area": {
            "x": 285.91,
            "y": 1359.88,
            "width": 3074.95,
            "height": 2601.65
          },
          "maxLength": 10,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "colores-huellita",
          "fitMode": "glyph-bounds"
        },
        {
          "id": "color-huella",
          "kind": "color",
          "z": 4,
          "paletteId": "colores-huellita"
        }
      ],
      "unitsPerMm": 39.28079406711655
    },
    {
      "id": "corazon-cottage-core",
      "version": 1,
      "viewBox": "0 0 3767.85 3956.71",
      "layers": [
        {
          "id": "pattern-base-patron-mascota",
          "kind": "pattern",
          "z": 0,
          "paletteId": "patrones-corazon"
        },
        {
          "id": "color-fondo",
          "kind": "color",
          "z": 1,
          "paletteId": "fondo-corazon"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": -41.578905118022476,
            "y": 1199.1043019632607,
            "width": 3774.7519558160457,
            "height": 1610.070479463479
          },
          "maxLength": 12,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-corazon",
          "fitMode": "glyph-bounds",
          "guideRotation": 48.999966185609594
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 27.54195783749013
    },
    {
      "id": "huesito-nombre",
      "version": 1,
      "viewBox": "0 0 5066.98 2673.54",
      "layers": [
        {
          "id": "color-base-color",
          "kind": "color",
          "z": 0,
          "paletteId": "papeles",
          "optionIds": [
            "kraft"
          ]
        },
        {
          "id": "pattern-patron-mascota",
          "kind": "pattern",
          "z": 1,
          "paletteId": "patrones-huesito-nombre"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 600.61,
            "y": 454.32,
            "width": 3865.7499999999995,
            "height": 1764.9000000000003
          },
          "maxLength": 12,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-huesito-nombre",
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 31.214454684342808
    },
    {
      "id": "corazon-foto-cottage",
      "version": 1,
      "viewBox": "0 0 3655.65 3347.41",
      "layers": [
        {
          "id": "pattern-base-patron-mascota",
          "kind": "pattern",
          "z": 0,
          "paletteId": "mascota-mini"
        },
        {
          "id": "mask-area-foto",
          "kind": "mask",
          "z": 1.5
        },
        {
          "id": "photo-area-foto",
          "kind": "photo",
          "z": 1,
          "area": {
            "x": 469.7899999999995,
            "y": 436.2299999999997,
            "width": 2771.53,
            "height": 2383.6400000000003
          },
          "maskLayerId": "mask-area-foto"
        },
        {
          "id": "color-marco",
          "kind": "color",
          "z": 2,
          "paletteId": "marco-corazon-foto"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 27.67398199807717
    },
    {
      "id": "pecesito-nombre",
      "version": 1,
      "viewBox": "0 0 2992.77 1865.85",
      "layers": [
        {
          "id": "pattern-base",
          "kind": "pattern",
          "z": 0,
          "paletteId": "rayas-pecesito"
        },
        {
          "id": "color-color",
          "kind": "color",
          "z": 1,
          "paletteId": "pecesito-color"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 526.77,
            "y": 415.07,
            "width": 2465.99,
            "height": 1217.19
          },
          "maxLength": 12,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-pecesito",
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 18.544748142594234
    },
    {
      "id": "botita-nombre",
      "version": 1,
      "viewBox": "0 0 510.92 765.23",
      "layers": [
        {
          "id": "pattern-base",
          "kind": "pattern",
          "z": 0,
          "paletteId": "mascota-mini",
          "optionIds": [
            "rosa-pastel",
            "rosa",
            "verde-pastel",
            "verde-heno",
            "rojo-navidad",
            "verde-musgo",
            "verde-pino"
          ]
        },
        {
          "id": "color-felpa",
          "kind": "color",
          "z": 1,
          "paletteId": "felpa-botita"
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 18.6709062279985,
            "y": 85.854737952828,
            "width": 467.66009082260297,
            "height": 201.200039074344
          },
          "maxLength": 12,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-botita",
          "colorOptionIds": [
            "blanco",
            "rojo-navidad"
          ],
          "fitMode": "glyph-bounds",
          "guideRotation": -15.999975600940244
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 5.656901171416551
    },
    {
      "id": "esfera-familia",
      "version": 1,
      "viewBox": "0 0 1996.06 1925.02",
      "layers": [
        {
          "id": "pattern-base",
          "kind": "pattern",
          "z": 0,
          "paletteId": "patrones-huesito-nombre",
          "optionIds": [
            "mascota-rosa-pastel",
            "mascota-rosa",
            "mascota-rojo-navidad",
            "mascota-verde-musgo",
            "liso-dorado",
            "liso-plateado"
          ]
        },
        {
          "id": "fixed-color-estatico",
          "kind": "fixed",
          "z": 1
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 0,
            "y": 687.33,
            "width": 1996.06,
            "height": 695.5500000000001
          },
          "maxLength": 20,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "marco-huesito",
          "colorOptionIds": [
            "dorado",
            "plateado",
            "rojo-metalico",
            "verde-metalico"
          ],
          "fitMode": "glyph-bounds"
        },
        {
          "id": "color-corazon",
          "kind": "color",
          "z": 3,
          "paletteId": "marco-corazon-foto",
          "optionIds": [
            "rosa",
            "rosa-pastel",
            "rojo-navidad",
            "dorado",
            "plateado"
          ]
        },
        {
          "id": "fixed-texto-predeterminado",
          "kind": "fixed",
          "z": 4
        },
        {
          "id": "fixed-adorno",
          "kind": "fixed",
          "z": 5
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 6
        }
      ],
      "unitsPerMm": 13.290674834370941
    },
    {
      "id": "gatito-nombre",
      "version": 1,
      "viewBox": "0 0 1973.43 1531.12",
      "layers": [
        {
          "id": "color-base",
          "kind": "color",
          "z": 0,
          "paletteId": "color-gatito",
          "optionIds": [
            "rosa-pastel",
            "dorado",
            "rojo-metalico",
            "plateado",
            "verde-metalico",
            "rojo-navidad",
            "verde-musgo"
          ]
        },
        {
          "id": "fixed-color",
          "kind": "fixed",
          "z": 1
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 0,
            "y": 415.57,
            "width": 1973.43,
            "height": 804.1600000000001
          },
          "maxLength": 12,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-gatito",
          "colorOptionIds": [
            "blanco",
            "rojo-navidad",
            "verde-pino",
            "dorado",
            "plateado",
            "verde-metalico",
            "rojo-metalico",
            "rosa-pastel"
          ],
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 14.218410017724109
    },
    {
      "id": "huellita-nombre",
      "version": 1,
      "viewBox": "0 0 1864.43 1662.69",
      "layers": [
        {
          "id": "color-base",
          "kind": "color",
          "z": 0,
          "paletteId": "base-huellita-nombre"
        },
        {
          "id": "fixed-contornos",
          "kind": "fixed",
          "z": 1
        },
        {
          "id": "text-area-texto",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 0,
            "y": 408.61,
            "width": 1864.43,
            "height": 1081.6099999999997
          },
          "maxLength": 10,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "colores-huellita",
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 15.62271139005036
    },
    {
      "id": "estrella-inicial",
      "version": 1,
      "viewBox": "0 0 908.13 865.99",
      "layers": [
        {
          "id": "color-base",
          "kind": "color",
          "z": 0,
          "paletteId": "estrella-instantanea",
          "optionIds": [
            "plateado",
            "dorado",
            "verde-metalico",
            "rojo-metalico"
          ]
        },
        {
          "id": "pattern-base-patron",
          "kind": "pattern",
          "z": 1,
          "paletteId": "patrones-estrella-inicial",
          "optionIds": [
            "kraft-rayas-rojo-navidad",
            "kraft-rayas-verde-musgo",
            "blanco-mascota-rosa",
            "blanco-mascota-rojo-navidad",
            "blanco-mascota-verde-musgo"
          ]
        },
        {
          "id": "text-area-inicial",
          "kind": "text",
          "z": 2,
          "area": {
            "x": 146.16,
            "y": 121,
            "width": 615.82,
            "height": 625.17
          },
          "maxLength": 1,
          "fontIds": [
            "writing-christmas",
            "thick",
            "mama",
            "holiday-seasons",
            "christmas",
            "andryan"
          ],
          "colorPaletteId": "texto-huesito",
          "fitMode": "glyph-bounds"
        },
        {
          "id": "fixed-ojillo",
          "kind": "fixed",
          "z": 3
        }
      ],
      "unitsPerMm": 6.931919668414665
    }
  ],
  "palettes": {
    "metalicos": [
      "dorado",
      "plateado",
      "rosa",
      "rojo-metalico"
    ],
    "papeles": [
      "verde-pino",
      "verde-claro",
      "rojo",
      "azul",
      "blanco",
      "kraft"
    ],
    "tipografia": [
      "blanco",
      "negro",
      "dorado",
      "plateado"
    ],
    "marco-huesito": [
      "dorado",
      "plateado",
      "rojo-metalico",
      "verde-metalico"
    ],
    "hueso": [
      "blanco-natural",
      "blanco-glitter"
    ],
    "texto-huesito": [
      "rojo-navidad",
      "verde-pino",
      "dorado",
      "plateado",
      "verde-metalico",
      "rojo-metalico"
    ],
    "estrella-instantanea": [
      "dorado",
      "plateado",
      "rojo-metalico",
      "verde-metalico",
      "rosa-metalico",
      "rojo-navidad",
      "verde-pino",
      "rosa"
    ],
    "texto-frase": [
      "rojo-navidad",
      "verde-pino",
      "verde-heno",
      "negro",
      "rosa"
    ],
    "marco-vintage": [
      "blanco-natural",
      "blanco-glitter",
      "rosa",
      "verde-heno",
      "dorado",
      "plateado"
    ],
    "foquito-cute": [
      "rosa-suave",
      "verde-dulce",
      "dorado",
      "plateado"
    ],
    "texto-foquito": [
      "blanco",
      "dorado",
      "plateado",
      "rojo-navidad",
      "verde-pino",
      "rosa",
      "verde-metalico",
      "rojo-metalico"
    ],
    "base-pinito": [
      "rosa-light",
      "blanco-glitter"
    ],
    "baston-cute": [
      "rosa",
      "rojo-navidad",
      "verde-pino",
      "verde-heno",
      "rojo-metalico",
      "verde-metalico",
      "dorado",
      "plateado"
    ],
    "colores-huellita": [
      "plateado",
      "dorado",
      "rojo-metalico",
      "verde-metalico",
      "rojo-navidad",
      "verde-pino",
      "blanco"
    ],
    "base-huellita-nombre": [
      "rosa",
      "rosa-pastel",
      "dorado",
      "rojo-metalico",
      "verde-metalico"
    ],
    "fondo-corazon": [
      "rosa",
      "rojo-navidad",
      "verde-pino",
      "verde-heno",
      "rojo-metalico",
      "dorado",
      "plateado",
      "blanco-glitter",
      "verde-metalico"
    ],
    "texto-corazon": [
      "blanco",
      "dorado",
      "plateado",
      "rojo-navidad",
      "rosa",
      "verde-heno"
    ],
    "texto-huesito-nombre": [
      "dorado",
      "plateado",
      "blanco",
      "rojo-navidad",
      "verde-pino"
    ],
    "pecesito-color": [
      "rojo",
      "blanco",
      "blanco-glitter",
      "verde-pino",
      "verde-musgo",
      "rosa"
    ],
    "felpa-botita": [
      "rosa-pastel",
      "blanco",
      "blanco-glitter"
    ],
    "texto-botita": [
      "blanco",
      "rojo-navidad"
    ],
    "color-gatito": [
      "rosa-pastel",
      "dorado",
      "rojo-metalico",
      "plateado",
      "verde-metalico",
      "rojo-navidad",
      "verde-musgo"
    ],
    "texto-gatito": [
      "blanco",
      "rojo-navidad",
      "verde-pino",
      "dorado",
      "plateado",
      "verde-metalico",
      "rojo-metalico",
      "rosa-pastel"
    ],
    "texto-pecesito": [
      "dorado",
      "plateado",
      "blanco",
      "rojo-navidad",
      "verde-pino"
    ],
    "marco-corazon-foto": [
      "rosa",
      "rosa-pastel",
      "rojo-navidad",
      "rojo-metalico",
      "dorado",
      "plateado",
      "verde-metalico"
    ],
    "telas": [
      "cuadros-rojo",
      "cuadros-verde",
      "tela-mascota"
    ],
    "mascota-mini": [
      "rosa-pastel",
      "rosa",
      "verde-pastel",
      "verde-heno",
      "rojo-navidad",
      "verde-musgo",
      "verde-pino"
    ],
    "rayas": [
      "rojo-navidad"
    ],
    "patrones-huellita": [
      "mascota-rosa-pastel",
      "mascota-rosa",
      "mascota-verde-pastel",
      "mascota-verde-heno",
      "mascota-rojo-navidad",
      "mascota-verde-musgo",
      "mascota-verde-pino",
      "rayas-rojo-navidad",
      "rayas-rosa-pastel",
      "rayas-verde-musgo"
    ],
    "patrones-corazon": [
      "mascota-rosa-pastel",
      "mascota-rosa",
      "mascota-verde-pastel",
      "mascota-verde-heno",
      "mascota-rojo-navidad",
      "mascota-verde-musgo",
      "mascota-verde-pino",
      "rayas-rosa-pastel",
      "rayas-rojo-navidad",
      "rayas-verde-pino",
      "rayas-verde-heno"
    ],
    "patrones-huesito-nombre": [
      "mascota-rosa-pastel",
      "mascota-rosa",
      "mascota-verde-pastel",
      "mascota-verde-heno",
      "mascota-rojo-navidad",
      "mascota-verde-musgo",
      "mascota-verde-pino",
      "rayas-rosa-pastel",
      "rayas-rosa",
      "rayas-verde-pastel",
      "rayas-verde-heno",
      "rayas-rojo-navidad",
      "rayas-verde-musgo",
      "rayas-verde-pino",
      "liso-rosa-pastel",
      "liso-rosa",
      "liso-verde-musgo",
      "liso-verde-pino",
      "liso-verde-heno",
      "liso-blanco",
      "liso-plateado",
      "liso-dorado",
      "liso-verde-metalico",
      "liso-rojo-metalico"
    ],
    "patrones-estrella-inicial": [
      "kraft-rayas-rojo-navidad",
      "kraft-rayas-verde-musgo",
      "blanco-mascota-rosa",
      "blanco-mascota-rojo-navidad",
      "blanco-mascota-verde-musgo"
    ],
    "rayas-pecesito": [
      "rosa-pastel",
      "rosa",
      "verde-pastel",
      "verde-heno",
      "rojo-navidad",
      "verde-musgo",
      "verde-pino"
    ]
  }
}
