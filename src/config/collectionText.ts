import { helpTopics } from "../domain/help/helpTopics";

export const commonText = {
  home: "Petu, inicio",
  orderNumber: "Número de pedido",
  orderPrompt: "Escriba el número asociado a su compra.",
  orderHelpLabel: "¿Dónde encuentro mi número de pedido?",
  orderHelp:
    "Su número de pedido fue enviado al correo electrónico que utilizó para realizar su compra en LolaPay. Si no lo encuentra, revise también su carpeta de spam o correo no deseado.",
  orderRequired: "Ingrese su número de pedido.",
  cancel: "Cancelar",
  continue: "Continuar",
  openWhatsApp: "Abrir WhatsApp",
  footer: "HECHO A MANO, PARA CELEBRAR SU NAVIDAD JUNTOS",
  previewEyebrow: "ASÍ VA QUEDANDO",
  progressLabel: (total: number, max: number) =>
    `${total} de ${max} posiciones configuradas`,
  privacyNotice: {
    title: "Cookies y uso de sus datos",
    scrollHint: "Deslice para leer todo el aviso.",
    browser:
      "Guardamos su diseño y, si agrega fotos, copias en este navegador para conservar su borrador. También recordamos aquí que cerró este aviso.",
    captcha:
      "Al preparar un pedido navideño se utiliza hCaptcha para prevenir abusos; este servicio puede usar cookies y tratar información de su dispositivo.",
    captchaLink: "Privacidad de hCaptcha",
    order:
      "Al enviar el pedido navideño, guardamos el diseño y las fotos originales en un servicio de alojamiento para preparar su pedido. Quien tenga el enlace del pedido puede consultarlo; quien conozca la dirección de una foto puede verla.",
    retention:
      "Las imagenes subidas a esta aplicación son eliminadas una vez realizado su pedido o en su defecto después de 20 días.",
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
    chooseDesign: "1. Elija su diseño",
    customizeDesign: "2. Personalice su diseño",
    startCustomization: "Personalizar su diseño",
    changeDesign: "Cambiar diseño",
    noCustomization: "Este diseño no tiene opciones de personalización.",
    changeDesignTitle: "¿Cambiar de diseño?",
    changeDesignDescription:
      "Se perderán los colores, texto y foto que haya personalizado en este diseño.",
    changeDesignConfirm: "Cambiar su diseño",
    loading: "Cargando plantilla...",
    preview: "Vista previa de su banderín",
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
    optionalText: "Puede agregar texto; es opcional",
    optionalPhoto: "Puede agregar una foto; es opcional",
    thumbnailError: "No se pudieron generar las miniaturas.",
    previewError: "No se pudo generar la vista previa.",
    phraseError: "No se pudo comprobar la frase.",
    invalidPhoto: "Este archivo no es compatible. Seleccione una imagen JPG, PNG o WebP.",
    photoTooLarge: "La foto supera los 15 MB. Seleccione una imagen más ligera.",
    photoReadError: "No se pudo abrir la foto. Selecciónela de nuevo o pruebe otra imagen JPG, PNG o WebP.",
    photoSaveError: "No se pudo guardar la foto en este navegador. Compruebe el espacio y los permisos de almacenamiento e inténtelo de nuevo.",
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
        title: "Cree su colección",
        description:
          "Vamos a crear su colección, recuerdo por recuerdo. Necesita completar 10 posiciones.",
      },
      add: {
        title: "Agregue su primer recuerdo",
        description:
          "Toque + en una posición vacía para comenzar. Deslice las tarjetas para recorrer las 10 posiciones.",
      },
      design: {
        title: "Elija un diseño",
        description:
          "Explore los diseños, toque el que más le guste y seleccione Personalizar diseño para continuar.",
      },
      colors: {
        title: "Cambie los colores",
        description:
          "Toque una muestra para cambiar los colores o patrones. Puede desplazarse para ver todas las opciones.",
      },
      text: {
        title: "Agregue texto",
        description:
          "Escriba un nombre o dedicatoria y elija su fuente y color. El texto es opcional.",
      },
      photo: {
        title: "Coloque una foto",
        description:
          "Toque Subir foto para elegir una imagen. Después puede moverla y ajustar su encuadre. La foto es opcional.",
      },
      finish: {
        title: "Termine su recuerdo",
        description:
          "Cuando termine de personalizarlo, toque Listo para volver a su colección.",
      },
      actions: {
        title: "Duplique o elimine",
        description:
          "Use los botones de la tarjeta para duplicar un recuerdo en una posición libre o eliminarlo con confirmación.",
      },
      progress: {
        title: "Su progreso",
        description:
          "El contador muestra cuántos recuerdos ha configurado de los 10 que necesita.",
      },
      order: {
        title: "Envíe su diseño",
        description:
          "Con los 10 recuerdos listos, toque Continuar, ingrese su número de pedido y envíe su diseño por WhatsApp.",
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
    "Deslice las tarjetas hacia la izquierda o la derecha para recorrer sus esferas.",
  unavailableDesign:
    "Hay diseños anteriores que no están disponibles en esta prueba.",
  complete: "¡Su colección está completa!",
  remaining: (count: number) =>
    `Complete los ${count} banderines restantes para continuar.`,
  checking: "Espere a que se compruebe la guirnalda.",
  designLoadError: "No se pudieron cargar los diseños.",
  textCheckError: "No se pudieron comprobar las frases.",
  draftPhotoError:
    "No se pudieron recuperar las fotos del borrador. Revise el almacenamiento del navegador e inténtelo de nuevo.",
  draftPhotoMissing:
    "Una o más fotos ya no están disponibles en este navegador. Vuelva a agregarlas; el resto de su colección se conservó.",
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
  savingOrder: "Esto puede tardar unos minutos. No cierre esta ventana.",
  preparingOrder: "Preparando su pedido y sus fotos...",
  startingOrder: "Iniciando el envío...",
  uploadingPhoto: (current: number, total: number) => `Subiendo foto ${current} de ${total}...`,
  confirmingOrder: "Confirmando su pedido...",
  loadingOrder: "Buscando su pedido y preparando los diseños...",
  loadingOrderPhotos: (current: number, total: number) => `Preparando foto ${current} de ${total}...`,
  loadingOrderHint: "Las fotos originales pueden tardar en descargarse. Mantenga esta página abierta.",
  loadingOrderSlow: "Está tardando más de lo habitual. Revise su conexión; si no avanza, recargue la página.",
  loadingPreview: "Preparando vista previa...",
  previewError: "No se pudo preparar esta vista previa. Inténtelo de nuevo; si continúa, contacte a Petu.",
  previewUnavailable: "El diseño de esta vista previa no está disponible. Contacte a Petu.",
  savedOrder: "Tu pedido está guardado. Abre WhatsApp para enviar el enlace.",
  orderLink: "Ver pedido guardado",
  orderErrorTitle: "No se pudo completar el envío",
  orderDraftSafe: "Su diseño sigue en este navegador.",
  orderSubmitError:
    "Ocurrió un problema inesperado. Complete nuevamente la verificación y vuelva a intentarlo. Si el problema continúa, contacte a Petu.",
  recoveredTitle: "Tu pedido",
  recoveredDescription: "Esta es una vista de solo lectura de tu guirnalda.",
  recoveredPhoto: "Abrir foto original",
  recoveredMissingPhoto:
    "Una o más fotos ya no están disponibles. El resto del pedido se conserva. Contacte a Petu para revisar cómo recuperar las fotos.",
  recoveredErrorTitle: "No se pudo abrir el pedido",
  recoveredError: "No se pudieron preparar los diseños del pedido. Revise su conexión y reintente; si continúa, contacte a Petu.",
  recoveredInvalid: "No se pudieron interpretar los datos o diseños de este pedido. Contacte a Petu para revisarlo.",
  recoveredPhotoError: (positions: number[]) =>
    `No se pudo cargar la foto de ${positions.length === 1 ? 'la posición' : 'las posiciones'} ${positions.join(', ')}. Revise su conexión y reintente; si continúa, contacte a Petu.`,
  recoveredCollectionError: "Esta colección no está disponible. Revise el enlace o contacte a Petu.",
  orderMessage: (order: string) => `Pedido: #${order}`,
  orderGreeting: "Hola, diseñé esta guirnalda para usted:",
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
      "Incluiremos su solicitud en el mensaje del pedido y le contactaremos para definir la silueta; podrá enviar una imagen de referencia por WhatsApp.",
    color: "Color del papel",
    back: "Atrás",
    save: "Guardar cambios",
    add: "Agregar banderín",
  },
  titleStart: "Diseñe su",
  titleAccent: "guirnalda",
  eyebrow: "UN FESTEJO MUY TUYO",
  topbarNote: "PAPEL PICADO HECHO CON CARIÑO",
  intro:
    "Elija sus banderines favoritos y arme una guirnalda que hable de ustedes.",
  builderLabel: "Guirnalda de 10 banderines",
  collectionTitle: "Tu guirnalda",
  complete: "¡Su guirnalda está completa!",
  remaining: (count: number) =>
    `Complete los ${count} banderines restantes para continuar.`,
  invalidLink: "No se pudo abrir la guirnalda del enlace.",
  dismissInvalidLink: "Usar mi borrador",
  replaceDraftTitle: "¿Abrir la guirnalda del enlace?",
  replaceDraftDescription:
    "Ya tiene una guirnalda guardada. Si abres el enlace, se reemplazará tu borrador actual.",
  replaceDraftConfirm: "Abrir su guirnalda",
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
