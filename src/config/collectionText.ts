import { helpTopics } from "../domain/help/helpTopics";

export const commonText = {
  home: "Petu, inicio",
  orderNumber: "Número de pedido",
  orderPrompt: "Escribe el número asociado a tu compra.",
  orderHelpLabel: "¿Dónde encuentro mi número de pedido?",
  orderHelp:
    "Tu número de pedido fue enviado al correo electrónico que utilizaste para realizar tu compra en LolaPay. Si no lo encuentras, revisa también tu carpeta de spam o correo no deseado.",
  orderRequired: "Ingresa tu número de pedido.",
  cancel: "Cancelar",
  continue: "Continuar",
  openWhatsApp: "Abrir WhatsApp",
  footer: "HECHO A MANO, HECHO PARA CELEBRAR",
  previewEyebrow: "ASÍ VA QUEDANDO",
  progressLabel: (total: number, max: number) =>
    `${total} de ${max} posiciones configuradas`,
  privacyNotice: {
    title: "Cookies y uso de tus datos",
    scrollHint: "Desliza para leer todo el aviso.",
    browser:
      "Guardamos tu diseño y, si agregas fotos, copias en este navegador para conservar tu borrador. También recordamos aquí que cerraste este aviso.",
    captcha:
      "Al preparar un pedido navideño se utiliza hCaptcha para prevenir abusos; este servicio puede usar cookies y tratar información de tu dispositivo.",
    captchaLink: "Privacidad de hCaptcha",
    order:
      "Al enviar el pedido navideño, guardamos el diseño y las fotos originales en un servicio de alojamiento para preparar tu pedido. Quien tenga el enlace del pedido puede consultarlo; quien conozca la dirección de una foto puede verla.",
    retention:
      "Las imagenes subidas a esta aplicación son eliminadas una vez realizado tu pedido o en su defecto después de 20 días.",
    close: "Entendido",
  },
} as const;

const defaultCarouselText = {
  positions: "Posiciones de la guirnalda",
  add: "Agregar",
  addPosition: (position: number) =>
    `Agregar banderín a la posición ${position}`,
  editPosition: (position: number, design: string) =>
    `Editar posición ${position}: ${design}`,
  duplicatePosition: (position: number) =>
    `Duplicar banderín de la posición ${position}`,
  duplicate: "Duplicar banderín",
  removePosition: (position: number) =>
    `Eliminar banderín de la posición ${position}`,
  remove: "Eliminar banderín",
  noSpace: "No hay posiciones libres para duplicar este banderín.",
  duplicated: (position: number) =>
    `Banderín duplicado en la posición ${position}.`,
  controls: "Controles del carrusel",
  previous: "Banderín anterior",
  next: "Banderín siguiente",
  overview: "Vista completa de la guirnalda",
  overviewTitle: "Vista completa",
  goToPosition: (position: number) => `Ir a la posición ${position}`,
} as const;

export const christmasText = {
  carousel: { ...defaultCarouselText },
  editor: {
    tabs: { design: "Diseño", colors: "Colores", text: "Texto", photo: "Foto" },
    chooseDesign: "1. Elige tu diseño",
    customizeDesign: "2. Personaliza tu diseño",
    startCustomization: "Personalizar diseño",
    changeDesign: "Cambiar diseño",
    noCustomization: "Este diseño no tiene opciones de personalización.",
    changeDesignTitle: "¿Cambiar de diseño?",
    changeDesignDescription:
      "Se perderán los colores, texto y foto que hayas personalizado en este diseño.",
    changeDesignConfirm: "Cambiar diseño",
    loading: "Cargando plantilla...",
    preview: "Vista previa del banderín",
    previewDesign: (name: string) => `Vista previa de ${name}`,
    photoFrame: "Encuadre de la foto",
    photoHandle: (handle: string) =>
      `Cambiar tamaño de foto, tirador ${handle}`,
    customization: "Personalización",
    collapse: "Contraer personalización",
    expand: "Expandir personalización",
    more: "Más opciones de personalización",
    moreIncomplete:
      "Más opciones de personalización; hay opciones opcionales sin completar",
    incomplete: "Hay opciones opcionales sin completar",
    optionalText: "Puedes agregar texto; es opcional",
    optionalPhoto: "Puedes agregar una foto; es opcional",
    thumbnailError: "No se pudieron generar las miniaturas.",
    previewError: "No se pudo generar la vista previa.",
    phraseError: "No se pudo comprobar la frase.",
    invalidPhoto: "Elige una imagen JPG, PNG o WebP.",
    photoTooLarge: "La foto debe pesar como máximo 15 MB.",
    photoReadError: "No se pudo leer la foto. Prueba con un JPG o PNG.",
    textLabel: "Dedicatoria",
    words: (count: number, max: number) => `${count}/${max} palabras`,
    phrasePlaceholder: "Escribe una frase",
    namePlaceholder: "Escribe un nombre",
    textTooLong: "El texto es demasiado largo para este diseño.",
    textSize: "Tamaño de letra",
    font: "Fuente",
    textColor: "Color del texto",
    textColors: "Colores del texto",
    photoTools: "Herramientas de foto",
    replacePhoto: "Reemplazar foto",
    uploadPhoto: "Subir foto",
    resetPhoto: "Restablecer encuadre",
    removePhoto: "Quitar foto",
    zoom: (percent: number) => `Acercar foto: ${percent}%`,
    photoInstructions:
      "Arrastra la foto para moverla y usa los tiradores del marco para ajustar su tamaño.",
    photoExcellent: "Calidad de impresión excelente.",
    photoAcceptable:
      "Calidad aceptable. Una foto de mayor resolución se verá más nítida.",
    photoPoor:
      "La foto tiene poca resolución para este tamaño y podría verse borrosa al imprimir.",
    photoHint: "JPG, PNG o WebP. La foto se recorta según la forma del diseño.",
  },
  helpDialog: {
    title: "Ayuda",
    close: "Cerrar",
    replay: "Ver tutorial nuevamente",
    topics: helpTopics,
  },
  tutorial: {
    heading: "Guía rápida",
    close: "Cerrar tutorial",
    start: "Comenzar",
    continue: "Continuar",
    understood: "Entendido",
    skip: "Saltar tutorial",
    steps: {
      intro: {
        title: "Crea tu colección",
        description:
          "Vamos a crear tu colección, recuerdo por recuerdo. Necesitas completar 10 posiciones.",
      },
      add: {
        title: "Agrega tu primer recuerdo",
        description:
          "Toca + en una posición vacía para comenzar. Desliza las tarjetas para recorrer las 10 posiciones.",
      },
      design: {
        title: "Elige un diseño",
        description:
          "Explora los diseños, toca el que más te guste y selecciona Personalizar diseño para continuar.",
      },
      colors: {
        title: "Cambia los colores",
        description:
          "Toca una muestra para cambiar los colores o patrones. Puedes desplazarte para ver todas las opciones.",
      },
      text: {
        title: "Agrega texto",
        description:
          "Escribe un nombre o dedicatoria y elige su fuente y color. El texto es opcional.",
      },
      photo: {
        title: "Coloca una foto",
        description:
          "Toca Subir foto para elegir una imagen. Después puedes moverla y ajustar su encuadre. La foto es opcional.",
      },
      finish: {
        title: "Termina tu recuerdo",
        description:
          "Cuando termines de personalizarlo, toca Listo para volver a tu colección.",
      },
      actions: {
        title: "Duplica o elimina",
        description:
          "Usa los botones de la tarjeta para duplicar un recuerdo en una posición libre o eliminarlo con confirmación.",
      },
      progress: {
        title: "Tu progreso",
        description:
          "El contador muestra cuántos recuerdos has configurado de los 10 que necesitas.",
      },
      order: {
        title: "Envía tu diseño",
        description:
          "Con los 10 recuerdos listos, toca Continuar, ingresa tu número de pedido y envía tu diseño por WhatsApp.",
      },
    },
  },
  titleStart: "Diseña tu",
  titleAccent: "recuerdo navideño",
  intro:
    "Elige los diseños que más te gusten. Y crea tu recuerdo personalizado.",
  builderLabel: "Guirnalda de 10 banderines",
  collectionTitle: "Tu colección",
  carouselHint:
    "Desliza las tarjetas hacia la izquierda o la derecha para recorrer tus esferas.",
  unavailableDesign:
    "Hay diseños anteriores que no están disponibles en esta prueba.",
  complete: "¡Tu colección está completa!",
  remaining: (count: number) =>
    `Completa los ${count} banderines restantes para continuar.`,
  checking: "Espera a que se compruebe la guirnalda.",
  designLoadError: "No se pudo cargar los diseños.",
  textCheckError: "No se pudieron comprobar las frases.",
  draftPhotoError:
    "No se pudieron recuperar las fotos del borrador. Revisa el almacenamiento del navegador e inténtalo de nuevo.",
  draftPhotoMissing:
    "Una o más fotos ya no están disponibles en este navegador. Vuelve a agregarlas; el resto de tu colección se conservó.",
  retry: "Reintentar",
  textIssueAt: (position: number, issue: string) =>
    `Banderín ${position}: ${issue}`,
  loading: "Cargando diseños...",
  help: "Ayuda",
  openHelp: "Abrir ayuda",
  editLabel: (position: number) => `Editar banderín ${position}`,
  itemHeading: (position: number) =>
    `RECUERDO ${String(position).padStart(2, "0")}`,
  finish: "Listo",
  finishLabel: "Terminar edición y volver a la colección",
  options: "Opciones del banderín",
  remove: "Eliminar banderín",
  removeTitle: "¿Eliminar este banderín?",
  removeDescription:
    "Se perderán su diseño y personalización, incluidos los colores, texto y foto que hayas agregado. La posición quedará disponible.",
  unavailableTitle: "Diseño no disponible",
  unavailableDescription: (design: string) =>
    `El diseño ${design} se conservó en tu borrador, pero no está disponible en esta prueba.`,
  replaceUnavailable: "Reemplazar por Marco huesito foto",
  orderSummary: "Resumen de tu guirnalda",
  captchaPrompt: "Completa la verificación para guardar tu pedido.",
  captchaError: "No se pudo completar la verificación. Inténtalo de nuevo.",
  captchaMissing: "Falta configurar la verificación de hCaptcha.",
  saveOrder: "Guardar pedido",
  savingOrder: "Guardando pedido y fotos. No cierres esta ventana...",
  savedOrder: "Tu pedido está guardado. Abre WhatsApp para enviar el enlace.",
  orderLink: "Ver pedido guardado",
  orderSubmitError:
    "No se pudo guardar el pedido. Tu borrador sigue aquí; inténtalo de nuevo.",
  recoveredTitle: "Tu pedido",
  recoveredDescription: "Esta es una vista de solo lectura de tu guirnalda.",
  recoveredPhoto: "Abrir foto original",
  recoveredMissingPhoto:
    "Una o más fotos ya no están disponibles. El resto del pedido se conserva.",
  recoveredError: "No se pudo abrir el pedido. Inténtalo de nuevo.",
  orderMessage: (order: string) => `Pedido: #${order}`,
  orderGreeting: "Hola, diseñé esta guirnalda:",
  orderText: (value: string) => `texto: ${value}`,
  orderPhoto: "con foto",
  orderFont: (value: string) => `fuente: ${value}`,
  orderTextColor: (value: string) => `color del texto: ${value}`,
  orderSize: (value: number) => `tamaño: ${value} pt`,
} as const;

export const dayOfTheDeadText = {
  carousel: { ...defaultCarouselText },
  editor: {
    title: (editing: boolean, position: number) =>
      editing
        ? `Edita el banderín ${position}`
        : `Agrega el banderín ${position}`,
    step: (step: number) => `Paso ${step} de 3`,
    steps: ["Forma", "Diseño", "Color"],
    chooseShape: "Elige la forma",
    shape: "Forma del banderín",
    semicircle: "Semicírculo",
    rectangle: "Rectángulo",
    chooseDesign: "Escoge un diseño",
    customize: "Color y personalización",
    name: "Nombre en los banderines",
    namePlaceholder: "Escribe un nombre",
    breed: "Raza o tipo de perro",
    breedPlaceholder: "Ejemplo: Labrador",
    breedHint:
      "Incluiremos tu solicitud en el mensaje del pedido y te contactaremos para definir la silueta; podrás enviar una imagen de referencia por WhatsApp.",
    color: "Color del papel",
    back: "Atrás",
    save: "Guardar cambios",
    add: "Agregar banderín",
  },
  titleStart: "Diseña tu",
  titleAccent: "guirnalda",
  eyebrow: "UN FESTEJO MUY TUYO",
  topbarNote: "PAPEL PICADO HECHO CON CARIÑO",
  intro:
    "Elige tus banderines favoritos y arma una guirnalda que hable de ustedes.",
  builderLabel: "Guirnalda de 10 banderines",
  collectionTitle: "Tu guirnalda",
  complete: "¡Tu guirnalda está completa!",
  remaining: (count: number) =>
    `Completa los ${count} banderines restantes para continuar.`,
  invalidLink: "No se pudo abrir la guirnalda del enlace.",
  dismissInvalidLink: "Usar mi borrador",
  replaceDraftTitle: "¿Abrir la guirnalda del enlace?",
  replaceDraftDescription:
    "Ya tienes una guirnalda guardada. Si abres el enlace, se reemplazará tu borrador actual.",
  replaceDraftConfirm: "Abrir guirnalda",
  remove: "Eliminar banderín",
  removeTitle: "¿Eliminar este banderín?",
  removeDescription:
    "Se perderán su diseño y personalización. La posición quedará disponible.",
  orderSummary: "Resumen de tu guirnalda",
  orderHeader: (order: string) =>
    `Pedido: #${order}\nHola, compré esta guirnalda`,
  orderSilhouette: (position: number, name: string) =>
    `para el banderín #${position} quiero silueta: ${name}`,
} as const;
