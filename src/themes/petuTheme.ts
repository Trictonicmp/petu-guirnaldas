import {
  createLightTheme,
  BrandVariants,
  Theme,
} from "@fluentui/react-components";

// Rampa de marca que integra #ffcbde (rosa pastel) y #ff7e9b (coral)
const petuBrandRamp: BrandVariants = {
  10: "#420D1B",
  20: "#5E1428",
  30: "#7B1C36",
  40: "#992545",
  50: "#B83055",
  60: "#D64168",
  70: "#EE5D80",
  80: "#FF7E9B", // ← Coral principal (reemplaza al terracota)
  90: "#FF98B0",
  100: "#FFB2C6",
  110: "#FFCBDE", // ← Rosa pastel principal rgb(255, 203, 222)
  120: "#FFD8E6",
  130: "#FFE4EE",
  140: "#FFF0F5",
  150: "#FFF7FA",
  160: "#FFFCFD",
};

export const petuLightTheme: Theme = {
  ...createLightTheme(petuBrandRamp),

  // Fondos claros basados en #fff2ef
  colorNeutralBackground1: "#fff2ef", // Fondo principal de la app
  colorNeutralBackground2: "#faebe7", // Superficies secundarias / tarjetas en reposo
  colorNeutralBackground3: "#f5e2dd", // Contenedores terciarios
  colorNeutralBackground1Hover: "#ffe4ee", // Hover suave rosado
  colorNeutralBackground1Pressed: "#ffcbde", // Presionado en rgb(255, 203, 222)

  // Tipografía y elementos neutros basados en #562000
  colorNeutralForeground1: "#562000", // Texto principal y títulos
  colorNeutralForeground2: "#783610", // Subtítulos e instrucciones
  colorNeutralForeground3: "#995229", // Textos secundarios y contadores
  colorNeutralForeground4: "#b87249", // Placeholders

  // Bordes armonizados con #fff2ef y #ffcbde
  colorNeutralStroke1: "#ebd5cf",
  colorNeutralStroke2: "#ffcbde",
  colorNeutralStrokeAccessible: "#8c4720",

  // Acentos de marca (Coral #ff7e9b para acciones principales y #ffcbde para superficies)
  colorBrandBackground: "#ff7e9b", // Botón principal (Continuar)
  colorBrandBackgroundHover: "#f26b8a", // Hover del botón principal
  colorBrandBackgroundPressed: "#e05877", // Presionado
  colorNeutralForegroundOnBrand: "#ffffff", // Texto sobre coral #ff7e9b
  colorBrandForeground1: "#ff7e9b", // Iconos activos, enlaces y acentos
  colorBrandForeground2: "#e05877",
  colorBrandStroke1: "#ff7e9b",
  colorBrandStroke2: "#ffcbde",

  // Radios de borde (incluyendo 2XLarge)
  borderRadiusMedium: "12px",
  borderRadiusLarge: "16px",
  borderRadiusXLarge: "20px",
  borderRadius2XLarge: "28px",
};
