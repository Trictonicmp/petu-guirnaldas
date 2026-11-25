# Plan de refactor: configurador de guirnaldas por capas

**Estado:** Propuesta revisada para aprobación e implementación\
**Tipo:** Documento de arquitectura, producto y ejecución\
**Enfoque:** Mobile-first\
**Stack:** Bun + Vite + React + TypeScript + Zustand + Fluent UI v9 +
Supabase\
**Pruebas:** `bun test` para dominio y servicios; pruebas E2E en
dispositivos móviles.

------------------------------------------------------------------------

# 1. Visión del producto

## 1.1 Propósito

La aplicación permite a los clientes configurar una guirnalda
personalizada compuesta exactamente por 10 banderines.

Los productos son diseños prediseñados por el negocio. Cada diseño puede
estar compuesto por varias capas de papel, pero el cliente únicamente
puede modificar las opciones que el negocio haya habilitado.

El cliente no crea diseños desde cero ni tiene acceso a herramientas de
diseño gráfico. Su experiencia consiste en:

1.  Entrar a una colección disponible.
2.  Seleccionar un diseño para cada uno de los 10 banderines.
3.  Personalizar los elementos permitidos.
4.  Visualizar el resultado.
5.  Revisar la guirnalda completa.
6.  Generar y guardar su pedido.

La aplicación debe ofrecer una experiencia sencilla para usuarios sin
conocimientos técnicos o de diseño.

## 1.2 Principios de diseño

-   **Productos prediseñados:** el negocio controla los diseños, las
    capas y las áreas editables.
-   **Personalización limitada:** el cliente solo puede modificar las
    opciones expresamente habilitadas.
-   **Vista previa como elemento principal:** el cliente siempre debe
    poder identificar cómo quedará su producto.
-   **Edición contextual:** los controles dependen del diseño
    seleccionado.
-   **Mobile-first:** la interfaz debe priorizar teléfonos y pantallas
    táctiles.
-   **Una sola fuente de renderizado:** preview, editor y exportación
    utilizan el mismo compositor SVG.
-   **Integridad de pedidos:** los pedidos deben conservar la versión
    exacta de cada plantilla utilizada.
-   **Separación de responsabilidades:** la interfaz no debe contener
    reglas de negocio propias del dominio.

## 1.3 Alcance funcional

La aplicación contempla:

-   Colecciones de productos por temporada o festividad.
-   Catálogo de diseños prediseñados.
-   Guirnaldas de exactamente 10 banderines.
-   Diseños independientes por banderín.
-   Capas fijas y editables.
-   Personalización de colores, patrones, texto y fotografías.
-   Vista previa SVG y previews rasterizados.
-   Guardado y recuperación de pedidos.
-   Exportación ZIP para producción.
-   Gestión de contenido mediante SVG creados en CorelDRAW.
-   Temas visuales por temporada.

## 1.4 Fuera de alcance

No se implementará:

-   Editor gráfico libre.
-   Creación de plantillas por parte del cliente.
-   Selección o edición de capas técnicas.
-   Dibujo libre.
-   Transformaciones libres de elementos controladas por el cliente. La plantilla sí puede declarar ángulos fijos permitidos para texto (por ejemplo, 60 grados); el cliente solo elige entre esas opciones y no puede arrastrar, rotar o deformar texto libremente.
-   Modificación de las máscaras de recorte.
-   Modificación de las capas fijas.
-   Administración de inventario.
-   Gestión de producción dentro de la aplicación.
-   Herramientas de diseño equivalentes a CorelDRAW.

------------------------------------------------------------------------

# 2. Decisiones de producto y UX

Esta sección establece las decisiones que deben respetarse durante todo
el refactor.

## 2.1 Colecciones y temporadas

La colección activa se determina mediante la ruta de la aplicación.

Ejemplo:

`/navidad-2026`

Otros ejemplos:

-   `/dia-de-muertos-2026`
-   `/san-valentin-2027`
-   `/mascotas`

La ruta identifica una colección publicada y determina el catálogo
disponible para el cliente.

### Reglas

1.  Cada colección tiene un identificador único.
2.  Cada colección contiene los diseños que pueden utilizarse en sus
    guirnaldas.
3.  El cliente no puede seleccionar diseños de otras colecciones.
4.  Los 10 banderines pueden utilizar diseños diferentes.
5.  Los diseños pueden repetirse entre banderines.
6.  La personalización disponible depende de cada plantilla.
7.  El cliente no debe seleccionar manualmente una temporada dentro del
    editor.
8.  La colección activa debe conservarse en el pedido.
9.  Una ruta inexistente o una colección no publicada debe mostrar un
    estado de colección no disponible.
10. No se debe cargar otra colección silenciosamente como fallback.

La validación de pertenencia a una colección debe existir en el dominio
y no depender exclusivamente de la interfaz.

### Cambio de colección

Si el usuario intenta navegar a otra colección mientras tiene una
configuración en curso:

-   No debe mezclarse el catálogo de ambas colecciones.
-   Cada colección tiene su propio borrador independiente. Al entrar a
    otra colección no se carga el borrador de la anterior.
-   Si existe un borrador de la colección a la que se entra, se
    muestra un modal para elegir «Continuar donde lo dejaste» o
    «Empezar de nuevo».
-   La navegación no debe modificar automáticamente la colección de un
    pedido existente.

La colección debe ser una dependencia explícita de la configuración de
la guirnalda.

## 2.2 Composición de la guirnalda

Una guirnalda contiene exactamente 10 posiciones.

Cada posición puede tener:

-   Un diseño seleccionado.
-   Una versión de plantilla.
-   Overrides de personalización.
-   Un estado de configuración.

Los 10 banderines son independientes.

No existe una plantilla global obligatoria para toda la guirnalda.

## 2.3 Estados de un banderín

Se deben distinguir tres estados visuales y funcionales:

  -----------------------------------------------------------------------
  Estado                              Descripción
  ----------------------------------- -----------------------------------
  Vacío                               No tiene diseño seleccionado.

  Configurado                         Tiene un diseño y todas las
                                      opciones marcadas como obligatorias
                                      por la plantilla están completas.

  Incompleto                          Tiene diseño, pero le faltan
                                      personalizaciones obligatorias.
  -----------------------------------------------------------------------

El estado incompleto se usa únicamente cuando una capacidad está
declarada explícitamente como obligatoria. El texto y la fotografía son
opcionales en el flujo actual: los avisos indican que se pueden
personalizar, pero no bloquean la guirnalda ni el envío.

La validación considera los requisitos específicos de la plantilla; la
ausencia de un override opcional no es un error.

## 2.4 Layout principal

Se conservará el concepto visual de la aplicación actual.

La interfaz tendrá tres zonas principales:

### A. Barra superior

Contiene:

-   Logo o identidad visual.
-   Acceso a ayuda.
-   Menú secundario, si se necesita.
-   Estado de guardado, cuando sea pertinente.

No debe convertirse en una barra de herramientas con todas las acciones
del editor.

### B. Vista de guirnalda y carrusel

La zona superior del editor contiene:

-   Indicador de progreso de la guirnalda.
-   Miniaturas de los 10 banderines.
-   Identificación de las posiciones.
-   Indicadores de estado.
-   Selección del banderín activo.

La zona central muestra el banderín seleccionado en un tamaño amplio.

Se conservará el comportamiento de carrusel horizontal, mostrando
parcialmente el siguiente banderín para comunicar que existe navegación.

### C. Panel inferior

Se conservará el panel inferior deslizable (bottom sheet).

Características:

-   Handle central para minimizar o expandir.
-   Altura inicial aproximada de un tercio del viewport.
-   Soporte para `dvh`.
-   Gestos compatibles con el desplazamiento interno.
-   Sin cubrir innecesariamente la vista previa.
-   Respeto de `prefers-reduced-motion`.

El panel inferior tendrá contenido contextual según la acción del
usuario.

No será un formulario fijo ni mostrará controles que no correspondan al
diseño seleccionado.

## 2.5 Borrador, guardado y envío

### Borrador local

-   La guirnalda se guarda automáticamente mientras el cliente edita.
-   El borrador (JSON) se persiste en localStorage con una clave por
    colección: `draft:<slug>`.
-   Las fotografías no caben en localStorage. Se guardan en
    **IndexedDB** como Blob y el override las referencia como
    `local:<photoId>`. Por cada foto se guardan dos versiones: la
    **original** (para subir y producción) y una **versión de edición**
    reducida (~1600 px de lado largo) usada solo en el editor, el
    carrusel y la vista previa.
-   Las fotografías no se suben a Supabase al elegirlas, solo al
    enviar.
-   El navegador puede borrar el almacenamiento local (por ejemplo,
    Safari iOS tras unos 7 días sin uso). Si falta una foto local, se
    quita la imagen del editor y se avisa con un mensaje amable, sin
    perder el resto del borrador.

### Envío del pedido

El pago se realiza en un paso previo a la edición. Enviar significa que
el cliente terminó su diseño y lo manda por WhatsApp para su
fabricación.

Al enviar:

1.  Se validan las 10 posiciones y las capacidades obligatorias
    declaradas por cada plantilla. Texto y fotografía pueden omitirse
    mientras la plantilla no los marque como obligatorios.
2.  Se suben las fotografías locales a Supabase.
3.  Se ejecuta `create_order` con una clave de idempotencia generada en
    el cliente y guardada en el borrador, para que un reintento no
    duplique el pedido.
4.  Se arma el mensaje de WhatsApp con el `orderId` y el enlace.

El pedido enviado es inmutable. Si el cliente vuelve a editar, se crea
un pedido nuevo.

### Retención de fotografías

-   Las fotografías subidas se conservan 20 días y luego se eliminan.
-   Al abrir un enlace cuya foto ya no existe, el editor limpia esa
    imagen y avisa al cliente.
-   Antes de enviar se informa: «Tus fotos se guardan 20 días».
-   El ZIP de producción debe descargarse antes de que expiren.

------------------------------------------------------------------------

# 3. Flujo de selección y personalización

## 3.1 Selección de un banderín vacío

Cuando el cliente toca una posición vacía:

1.  Se establece esa posición como banderín activo.
2.  Se abre el panel inferior.
3.  Se muestra la sección Diseño.
4.  Se presenta el catálogo de la colección activa.
5.  El cliente selecciona un diseño.
6.  Se crea la configuración inicial del banderín.
7.  Se actualiza la vista previa.
8.  Se muestran las opciones de personalización disponibles para esa
    plantilla.

El catálogo debe mostrar tarjetas visuales de los productos terminados.

Cada tarjeta debe contener:

-   Imagen o miniatura.
-   Nombre del diseño.
-   Breve indicación de las opciones personalizables.
-   Estado de disponibilidad, cuando corresponda.

No se mostrarán SVG técnicos, nombres internos de capas ni
identificadores de implementación.

## 3.2 Selección de un banderín configurado

Cuando el cliente selecciona un banderín existente:

1.  Se establece como activo.
2.  Se carga su configuración.
3.  Se muestra su vista previa.
4.  Se generan las pestañas correspondientes a su plantilla.
5.  Se conserva su estado anterior.

No se deben reiniciar los overrides al cambiar de banderín.

## 3.3 Cambio de diseño

El cliente puede cambiar el diseño de un banderín dentro de la colección
activa.

Antes de reemplazar una plantilla se debe evaluar la compatibilidad de
sus overrides.

Reglas:

-   Conservar valores que sigan siendo compatibles cuando sea posible.
-   Identificar los valores incompatibles.
-   Solicitar confirmación cuando el cambio implique perder
    personalizaciones.
-   Si el cliente cancela, conservar la configuración anterior.
-   No eliminar información silenciosamente.

La lógica de compatibilidad debe pertenecer al dominio.

------------------------------------------------------------------------

# 4. Toolbar inferior: pestañas dinámicas

## 4.1 Decisión principal

Se utilizará `TabList` de Fluent UI v9 para organizar las herramientas
de personalización.

Las pestañas representan categorías de personalización, no capas
técnicas individuales.

Las pestañas se generan dinámicamente según las capacidades declaradas
por la plantilla.

## 4.2 Pestañas disponibles

### Diseño

Permite seleccionar o cambiar la plantilla del banderín.

-   Muestra los diseños de la colección activa.
-   No permite seleccionar diseños de otras colecciones.
-   No modifica capas individuales.
-   Debe estar disponible para todos los banderines.

### Color

Permite cambiar los colores habilitados por el negocio.

-   Mostrar muestras visuales.
-   Utilizar únicamente colores de la paleta autorizada.
-   No mostrar selectores hexadecimales al cliente.
-   La opción puede controlar una o varias capas internas agrupadas.
-   Una opción comercial puede incluir un acabado (por ejemplo,
    escarcha) y metadatos de producción. El cliente solo elige opciones
    predefinidas por el diseño.
-   Las opciones de color/acabado pueden restringirse según otras
    opciones seleccionadas; esas compatibilidades se validan en dominio
    y no solo ocultando controles en la interfaz.

### Patrón

Permite seleccionar patrones predefinidos.

-   Mostrar miniaturas visuales.
-   Respetar el área de aplicación declarada por la plantilla.
-   No permitir que el usuario cree patrones.
-   No mostrar esta pestaña si el diseño no tiene patrones disponibles.
-   Los patrones repetibles se definen como celdas SVG independientes,
    con tamaño físico declarado. Cada plantilla especifica el área de
    aplicación y las combinaciones de patrón/fondo/acabado permitidas;
    el cliente no ajusta escala ni posición libremente.

### Texto

Permite personalizar texto.

-   Campo de entrada.
-   Límite de caracteres definido por plantilla.
-   Tipografías permitidas.
-   Soporte para caracteres en español.
-   Las frases se centran horizontal y verticalmente en el área guía;
    cualquier alineación alternativa debe declararse para el diseño.
-   Previsualización inmediata.
-   Conversión a trazos para exportación de corte.
-   La plantilla puede permitir texto de frase de hasta 30 palabras y
    declarar tamaños predefinidos en puntos. El texto se distribuye en
    varias líneas y se centra horizontal y verticalmente dentro del área
    guía.
-   La plantilla también puede declarar un modo de inicial: una sola
    letra, convertida a mayúscula, centrada y ajustada al mayor tamaño
    posible dentro del área guía, sin deformarla.
-   La plantilla declara los ángulos de texto permitidos. Puede ofrecer
    horizontal, vertical o un ángulo fijo como 60 grados; no se ofrece
    rotación libre.
-   Si el texto no cabe con el tamaño elegido, se avisa y se pide
    corregirlo antes del envío; nunca se recorta silenciosamente.

No se implementará edición tipográfica libre.

### Foto

Permite cargar y acomodar una fotografía.

-   Selección de archivo.
-   Previsualización.
-   Movimiento mediante arrastre.
-   Escalado mediante gesto de pinza.
-   Restablecimiento del encuadre.
-   Sugerencia de calidad no bloqueante.
-   Reemplazo de fotografía.

La pestaña solo aparece si la plantilla declara una opción de
fotografía.

## 4.3 Reglas de generación de pestañas

-   Diseño siempre está disponible.
-   Las demás pestañas dependen de las capacidades de la plantilla.
-   No se muestran pestañas sin controles disponibles.
-   El orden debe ser consistente entre diseños.
-   Cambiar de pestaña no elimina valores anteriores.
-   Cambiar de banderín actualiza las pestañas sin perder la selección
    de los demás banderines.
-   Si una plantilla no tiene opciones adicionales, el panel debe
    mostrar un mensaje adecuado y permitir volver al catálogo.

Orden recomendado:

`Diseño → Color → Patrón → Texto → Foto`

No se debe mostrar una pestaña por cada capa SVG.

## 4.4 Controles comerciales frente a capas técnicas

Una plantilla puede tener varias capas técnicas que correspondan a una
única opción comercial.

Ejemplo:

-   `color-fondo`
-   `color-borde`
-   `color-detalle`

Estas capas pueden agruparse bajo una opción comercial llamada
«Colores».

De igual manera, una fotografía y su máscara son estructuras técnicas
que se presentan como una única opción «Foto».

La interfaz debe trabajar con opciones comerciales declaradas en el
manifest, no inferir toda la experiencia únicamente a partir de
`LayerKind`.

------------------------------------------------------------------------

# 5. Edición directa sobre la vista previa

## 5.1 Principio

La vista previa será interactiva únicamente cuando la opción
correspondiente esté activa.

El carrusel no será un interruptor automático del modo de edición.

Se distinguen:

-   **Banderín activo:** posición seleccionada en el carrusel.
-   **Herramienta activa:** pestaña seleccionada en el panel inferior.
-   **Elemento editable:** objeto que puede manipularse según la
    herramienta activa.

El banderín puede permanecer centrado en el carrusel mientras el usuario
trabaja con sus controles.

## 5.2 Interacción con fotografías

El cliente podrá acomodar la fotografía directamente sobre la vista
previa.

Controles:

-   Arrastrar para mover.
-   Pinza para escalar.
-   Seleccionar para mostrar el estado de edición.
-   Acción para ajustar o centrar.
-   Acción para reemplazar fotografía.

No se habilitarán rotación libre ni deformaciones en esta primera
versión.

### Handles y selección

Cuando la herramienta Foto está activa:

-   Mostrar sobre la vista previa un marco de selección alineado con el
    contenido fotográfico y ocho handles (esquinas y centros de borde)
    para redimensionarlo.
-   Arrastrar dentro del marco mueve la fotografía; arrastrar sus handles
    cambia el zoom sin deformarla.
-   La fotografía debe mostrar un indicador visual de selección.
-   Los handles deben representar el contenido fotográfico, no la
    máscara.
-   La interacción debe ser reconocible y cómoda en pantallas táctiles.
-   No deben interferir con la navegación del carrusel.
-   Los controles deben desaparecer al salir de la herramienta Foto.

La interacción debe funcionar correctamente en Safari iOS y Chrome
Android.

## 5.3 Máscaras de recorte

La forma de recorte pertenece a la plantilla y es definida previamente
por el diseñador.

Puede ser:

-   Circular.
-   Rectangular.
-   En forma de corazón.
-   En forma de estrella.
-   Una silueta irregular.
-   Cualquier geometría compatible con SVG y el compositor.

El cliente nunca puede modificar la forma de la máscara.

La máscara permanece fija mientras la fotografía se mueve y escala.

### Reglas técnicas

1.  La máscara debe estar declarada en la plantilla.
2.  La fotografía debe utilizar la máscara correspondiente.
3.  La máscara debe conservarse en preview y exportación.
4.  La fotografía no debe generar huecos dentro del área de recorte.
5.  El movimiento y escalado deben respetar los límites establecidos.
6.  El rectángulo delimitador de la máscara puede utilizarse para
    posicionamiento, pero no sustituye la geometría real de recorte.
7.  La máscara debe aplicarse mediante `clipPath` o el mecanismo
    equivalente soportado por el compositor.
8.  El exportador debe utilizar la misma geometría.

### Comportamiento inicial

Al subir una fotografía:

-   Centrarla automáticamente.
-   Escalarla para cubrir el área de recorte.
-   Evitar espacios vacíos.
-   Permitir ajustar el encuadre.
-   Ofrecer «Ajustar a la forma» para restaurar el encuadre inicial.

El sistema debe contemplar fotografías con proporciones distintas.

Los límites de escala y movimiento deben definirse en función de la
máscara y de la estrategia de encuadre.

No asumir que todas las máscaras son rectangulares.

## 5.4 Calidad de fotografías

La calidad nunca bloqueará la personalización.

Se debe:

-   Detectar resoluciones potencialmente insuficientes.
-   Mostrar una advertencia amigable.
-   Permitir continuar.
-   Generar una versión de edición reducida (~1600 px) para el editor y
    conservar la original para la subida.
-   Evitar que una imagen de gran tamaño afecte innecesariamente el
    rendimiento del editor.

## 5.5 Interacción con texto

La edición del texto se realizará principalmente desde el panel
inferior.

El cliente podrá:

-   Escribir texto.
-   Seleccionar una fuente permitida.
-   Utilizar alineación horizontal o vertical limitada y seleccionar
    únicamente los ángulos declarados por la plantilla.
-   En diseños de frase, escribir hasta 30 palabras, seleccionar un
    tamaño predefinido en puntos y ver el texto centrado en varias
    líneas dentro del área guía.
-   Visualizar los cambios inmediatamente.
-   Centrar el texto mediante una acción.

Las frases impresas dentro de un área guía se mantienen centradas y no
se pueden mover directamente. Para otros textos, el movimiento solo se
habilita si la plantilla lo permite.

La inicial también se mantiene centrada y no se mueve directamente. Su
tamaño se calcula automáticamente según la fuente y el área; no se
deforma ni se recorta. La vista previa debe coincidir con el texto
convertido a trazos para producción.

No se permitirá salir del área editable ni modificar libremente su
tamaño, rotación o deformación. Los ángulos y los tamaños seleccionables
son presets declarados por diseño, no controles arbitrarios.

### Reglas iniciales

-   Longitud máxima declarada por plantilla.
-   En nombres con ajuste al área, la altura visible de las letras llena
    el alto disponible y se reduce proporcionalmente solo si el ancho
    del texto lo requiere. El cálculo usa métricas de la fuente real.
-   Límite opcional de palabras declarado por plantilla (hasta 30 para
    frases).
-   Fuentes aprobadas.
-   Tamaños en puntos permitidos por plantilla cuando se trate de texto
    impreso de frase.
-   Glifos en español: `ñ`, vocales acentuadas y signos de apertura.
-   En modo inicial, aceptar una sola letra española, incluida `ñ` y
    las vocales acentuadas, normalizarla a mayúscula y avisar cuando la
    entrada no sea válida o la fuente no contenga el glifo. Una inicial
    vacía no bloquea el envío salvo que la plantilla la haga obligatoria.
-   Distribución multilínea centrada y comprobación con métricas reales
    de fuente. Si el tamaño elegido no cabe, se muestra un error y no se
    permite enviar hasta corregir o borrar el texto.
-   Ángulos permitidos declarados por plantilla; el área guía puede
    tener una matriz affine de Corel con rotación.
-   Conversión a trazos para SVG de corte.

------------------------------------------------------------------------

# 6. Modelo de datos

Se conserva la propuesta original como base, ampliándola para soportar
colecciones, opciones comerciales y máscaras personalizadas.

## 6.1 Capas

``` ts
type LayerKind =
  | 'fixed'
  | 'mask'
  | 'color'
  | 'pattern'
  | 'text'
  | 'photo'

type Rect = {
  x: number
  y: number
  width: number
  height: number
  rotation?: number
}

type Layer = {
  id: string
  kind: LayerKind
  z: number
  editable: boolean

  paletteId?: string
  area?: Rect
  elevation?: 0 | 1 | 2 | 3
}
```

`area` representa el área delimitadora permitida para texto o
fotografía.

Para un rectángulo guía rotado, `x`, `y`, `width` y `height` describen
el rectángulo local antes de rotarlo; `rotation` es el ángulo en grados
alrededor de su centro. El importador debe resolver la matriz affine que
Corel exporta y conservar tamaño, posición y ángulo en coordenadas del
`viewBox`.

La geometría de recorte vive en una capa `mask-*` del SVG. Las capas de
tipo `mask` no son editables. La capacidad de foto la referencia con
`maskLayerId`; no existe un campo `mask` en `Layer`, para mantener una
única fuente de verdad.

La implementación debe investigar si el modelo necesita una definición
geométrica adicional para máscaras complejas, sin convertir el área
rectangular en sustituto de la máscara.

## 6.2 Plantillas

``` ts
type Template = {
  id: string
  version: number
  viewBox: string
  layers: Layer[]
  season?: string

  capabilities: TemplateCapability[]
}
```

La estructura `capabilities` representa las opciones que el cliente
puede personalizar.

Su esquema definitivo debe definirse durante la implementación, pero
debe contemplar:

-   Identificador de la opción comercial.
-   Tipo de control.
-   Capas que controla.
-   Configuración específica.
-   Disponibilidad.
-   Reglas de validación.

Ejemplo conceptual:

``` ts
type TemplateCapability =
  | {
      id: string
      kind: 'color'
      label: string
      layerIds: string[]
      paletteId: string
    }
  | {
      id: string
      kind: 'pattern'
      label: string
      layerIds: string[]
      patternIds: string[]
    }
  | {
      id: string
      kind: 'text'
      label: string
      layerId: string
      area: Rect
      mode?: 'text' | 'initial'
      maxLength: number
      maxWords?: number
      fontIds: string[]
      fontSizesPt?: number[]
      allowedAnglesDeg?: number[]
    }
  | {
      id: string
      kind: 'photo'
      label: string
      layerId: string
      maskLayerId: string
      area: Rect
    }
```

Este ejemplo es orientativo. El agente debe evaluar cómo integrarlo con
el modelo actual sin duplicar información ni romper las decisiones ya
implementadas en E1 y E2.

## 6.3 Overrides

``` ts
type Overrides = Record<
  string,
  {
    color?: string
    patternId?: string
    text?: string
    fontId?: string

    photo?: {
      url: string
      x: number
      y: number
      scale: number
      rotation?: number
    }
  }
>
```

Las transformaciones de fotografía deben almacenarse de forma
determinista.

Si se modifica el sistema de coordenadas, se debe documentar su relación
con `viewBox`, `area` y `mask`.

No almacenar valores dependientes del viewport del dispositivo.

## 6.4 Elementos de guirnalda

``` ts
type GarlandItem = {
  id: string
  templateId: string
  version: number
  overrides: Overrides
}

type Garland = {
  id: string
  collectionId: string
  items: GarlandItem[]
}
```

La guirnalda siempre debe contener exactamente 10 posiciones.

La colección activa debe conservarse en el modelo.

## 6.5 Colecciones

El agente debe definir un modelo de colección que contemple:

-   `id`
-   `slug`
-   `name`
-   `description`
-   `published`
-   `season`
-   `templateIds`
-   `themeId`
-   `version`, cuando sea necesario.

El `slug` debe permitir resolver rutas como `/navidad-2026`.

La pertenencia de una plantilla a una colección debe poder validarse
desde el dominio.

------------------------------------------------------------------------

# 7. Convención para diseñadores (CorelDRAW)

Se conserva la convención de capas del documento original.

El nombre de la capa de Corel se exporta como `id` del grupo.

Formato:

`<kind>-<nombre>`

Ejemplos:

-   `color-aro`
-   `photo-principal`
-   `text-nombre`
-   `fixed-arbol`
-   `mask-principal`

Reglas:

-   Minúsculas.
-   Números.
-   Guiones.
-   Sin espacios.
-   Sin acentos.
-   Sin guiones bajos.
-   El orden de capas en Corel define el orden `z`.

Las capas `photo-*` y `text-*` definen áreas editables.

Para una inicial se utiliza también un rectángulo guía de texto; el
modo de inicial y las fuentes permitidas se declaran en la configuración
del diseño, no se deducen solo del nombre de la capa. El rectángulo guía
no forma parte del resultado visible o de producción.

Las máscaras deben poder asociarse explícitamente con su fotografía.

Ejemplo:

`mask-principal` ↔ `photo-principal`

Las paletas se definen en el manifest, no en el nombre de la capa.

Las sombras se declaran mediante `elevation`.

Tareas de ingesta:

-   Eliminar `<metadata>`.
-   Normalizar sufijos numéricos automáticos de Corel.
-   Prefijar clases CSS.
-   Prefijar IDs de gradientes.
-   Evitar colisiones entre plantillas.
-   Validar IDs duplicados.
-   Verificar máscaras y referencias.
-   Conservar correctamente los grupos necesarios para el compositor.

Se mantiene pendiente la validación de sufijos automáticos y nombres
duplicados mediante fixtures reales.

------------------------------------------------------------------------

# 8. Arquitectura de renderizado

## 8.1 Compositor SVG

Se mantiene un único compositor propio:

``` ts
render(template, overrides) => string
```

No utilizar Konva ni Fabric.

El compositor será responsable de:

-   Renderizar capas.
-   Aplicar colores.
-   Aplicar patrones.
-   Insertar texto.
-   Insertar fotografías.
-   Aplicar máscaras.
-   Aplicar sombras declaradas.
-   Resolver IDs internos.
-   Producir SVG determinista.

El mismo compositor se utilizará para:

-   Editor.
-   Vista previa.
-   Exportación.

## 8.2 Renderizado interactivo

La vista previa principal puede utilizar el SVG vivo mientras se edita.

Las transformaciones de fotografía o texto deben actualizar los
overrides y solicitar un nuevo renderizado.

No se deben manipular independientemente las estructuras SVG desde
componentes React.

## 8.3 Rasterización y caché

El carrusel utilizará previews rasterizados y cacheados por hash de
configuración.

El SVG vivo se utilizará en el contexto de edición.

Se conserva:

-   Hash estable de configuración.
-   Caché LRU en memoria.
-   Invalidación al cambiar overrides.
-   IndexedDB como mejora opcional.
-   Rasterización compatible con Safari iOS y Chrome Android.

Las fotos deben incrustarse como data URL antes de rasterizar.

Objetivo:

-   Preview por banderín en menos de 300 ms con caché fría en
    dos dispositivos de referencia (un Android de gama baja y un
    iPhone), a definir en E0/E7.
-   Evitar parpadeos al cambiar de banderín.
-   Evitar renderizados innecesarios.

------------------------------------------------------------------------

# 9. Backend y pedidos (Supabase)

Se conserva Supabase como infraestructura para pedidos y fotografías.

## 9.1 Modelo de pedidos

Tabla propuesta:

`orders(id corto, items jsonb, created_at)`

El pedido debe almacenar:

-   Identificador.
-   Colección.
-   Diez posiciones.
-   Plantilla de cada posición.
-   Versión de cada plantilla.
-   Overrides.
-   Referencias a fotografías.
-   Fecha de creación.

El esquema definitivo debe conservar la posibilidad de recuperar pedidos
antiguos aunque el catálogo cambie.

## 9.2 Seguridad

Se mantienen las decisiones originales:

-   RLS activo.
-   Sin permisos directos para `anon` sobre operaciones sensibles.
-   Escritura mediante `create_order(items)`.
-   Lectura mediante `get_order(id)`.
-   Sin update/delete desde cliente.
-   Validación del JSON.
-   Máximo de 10 elementos.
-   URLs permitidas únicamente del bucket correspondiente.
-   ID aleatorio de al menos 10 caracteres.
-   Bucket `photos` con políticas de lectura y subida definidas.

Las políticas deben probarse con un cliente anónimo.

### Acceso a fotografías

Decisión: las fotos son **públicas para quien tenga la URL** y se
protegen por no ser adivinables (nombre `<uuid>.<ext>`, sin listado
público del bucket) y por la **retención de 20 días**, tras la cual se
eliminan. No se exige autenticación para verlas. La autenticación
aplica solo a la descarga de archivos de producción (modo taller,
§10.1).

## 9.3 Antiabuso

Se mantienen:

-   Turnstile.
-   Rate limit en subida de fotografías.
-   Límites de tamaño y tipo de archivo.
-   Spend cap.
-   Alertas de uso.
-   Cloudflare delante del dominio.
-   Limpieza de fotografías huérfanas.

## 9.4 Guardado y recuperación

La URL debe incluir el `orderId` cuando corresponda.

Las fotografías de un pedido expiran a los 20 días. Si al recuperar un
pedido una foto ya no existe, se limpia esa imagen en el editor y se
avisa al cliente; el resto del pedido se conserva.

La recuperación debe reconstruir el mismo resultado visual utilizando la
versión de plantilla guardada.

Un pedido antiguo no debe depender de la versión actual del catálogo.

------------------------------------------------------------------------

# 10. Exportación

El entregable será un ZIP con:

1.  SVG compuesto.
2.  SVG de corte.
3.  Fotografías utilizadas.
4.  `order.json`.

El SVG de corte debe tener el texto convertido a trazos.

El SVG compuesto debe conservar las estructuras necesarias para el
producto final.

Se debe mantener la máscara de fotografía tanto en preview como en
exportación.

El exportador debe utilizar la misma configuración y compositor que la
vista previa.

Criterios:

-   El ZIP contiene los archivos esperados.
-   Los nombres son válidos.
-   No existen referencias rotas.
-   Los IDs internos no colisionan.
-   El texto está convertido a paths en el SVG de corte.
-   Las fotografías se conservan.
-   El pedido puede reconstruirse desde `order.json`.
-   Las versiones de plantillas están identificadas.

## 10.1 Vista de pedido y modo taller

El enlace del pedido (`/<slug>/pedido/<orderId>`) que llega por WhatsApp
abre una **vista de pedido de solo lectura**:

-   Cualquier persona con el enlace ve la guirnalda y cada banderín
    renderizados con la versión de plantilla guardada y las fotos
    subidas.
-   El **modo taller** habilita la descarga de los archivos de
    producción (SVG compuesto con fotos incrustadas, SVG de corte con
    texto a trazos y ZIP completo). Se genera en el navegador con el
    mismo compositor.
-   El modo taller requiere inicio de sesión con Supabase Auth, solo
    para el dueño del negocio. Un cliente con el enlace no ve ni puede
    descargar los archivos de producción.
-   Las fotos expiran a los 20 días: los archivos deben descargarse
    al recibir el pedido.
-   Las fotos incrustadas en el SVG requieren CORS en el bucket y
    resolución suficiente para impresión. Las fotos del pedido se suben
    en su resolución original (ver PBI 4.2), no la versión de edición.

------------------------------------------------------------------------

# 11. Pipeline de contenido (plantillas estáticas)

Los diseños nuevos se agregan al repositorio y se publican con un
deploy. El objetivo de publicar sin deploy queda como fase futura.

## 11.1 CLI de ingesta

Comando:

``` bash
bun run content:ingest <svg>
```

Responsabilidades:

-   Validar convención de nombres.
-   Procesar SVG mediante SVGO.
-   Eliminar metadata.
-   Prefijar clases e IDs.
-   Validar máscaras.
-   Validar referencias entre capas.
-   Generar manifest.
-   Generar miniatura.
-   Reportar errores comprensibles.

## 11.2 Catálogo y almacenamiento de plantillas

**Decisión:** en esta iteración las colecciones y plantillas son
estáticas y se incluyen en el repositorio y en el build del frontend,
en `templates/<id>/v<n>/` (SVG, manifest y miniatura).

-   Cada colección se carga con lazy load, no en el bundle principal.
-   Git es el historial de versiones.
-   Las versiones publicadas no se modifican ni se eliminan.
-   Los pedidos guardan solo `templateId@version`, no el SVG.
-   No hay catálogo remoto ni fallback de red. Las colecciones
    anteriores se descartan al terminar su temporada.

El catálogo remoto (publicar sin deploy) queda como fase futura.

## 11.3 Publicación

GitHub Actions validará el contenido en cada push; el despliegue
publica las plantillas junto con el build.

El proceso debe fallar si un SVG viola la convención.

## 11.4 Inmutabilidad

Las plantillas deben identificarse como:

`templateId@version`

Una plantilla publicada no debe modificarse de manera que rompa pedidos
antiguos.

Los pedidos deben seguir utilizando su versión original.

------------------------------------------------------------------------

# 12. Temporadas, colecciones y temas

Se conserva una sola aplicación con un sistema de temas.

No se crearán aplicaciones ni páginas con lógica independiente para cada
temporada.

## 12.1 Colección frente a tema

Son conceptos relacionados, pero diferentes:

**Colección:**

Determina qué diseños puede utilizar el cliente.

Ejemplo: `navidad-2026`.

**Tema:**

Determina la apariencia de la aplicación:

-   Tokens Fluent.
-   Banner.
-   Popup.
-   Loader.
-   Elementos visuales de temporada.

La colección puede estar asociada a un tema, pero no debe confundirse
con él.

## 12.2 Resolución por ruta

La ruta identifica la colección con el patrón `/:collectionSlug`.

Ejemplo:

`/navidad-2026`

Decisiones de rutas (se definen en esta iteración):

-   El nivel de producto no forma parte de la ruta por ahora; agregarlo
    después no rompe las rutas existentes.
-   Los enlaces actuales (`/?g=...`) se abren solo si el costo es bajo:
    se reutiliza el parser existente y `domain/template/legacy.ts`, y se
    resuelven contra la colección Día de Muertos. Si requiere una capa
    de compatibilidad propia, se descarta (decisión del usuario). El
    estado persistido de Día de Muertos sigue el mismo criterio.
-   `/` redirige a la colección publicada vigente (decisión del usuario);
    no hay landing por ahora.
-   El hosting debe tener fallback de SPA para las rutas de colección.

La aplicación resuelve el slug y obtiene la colección correspondiente.

La colección determina el catálogo disponible.

El tema asociado se aplica cuando corresponda.

El sistema no debe permitir que una configuración utilice plantillas que
no pertenezcan a su colección.

## 12.3 Configuración remota

Se mantiene un modelo de configuración de temporada similar a:

``` ts
type Season = {
  id: string
  from: string
  to: string
  fluentTokens: Record<string, string>
  banner?: string
  popup?: string
  loader?: string
  collectionIds: string[]
}
```

La resolución de temporada debe considerar la zona horaria de México.

La configuración remota no sustituye la resolución de colecciones por
ruta.

## 12.4 Accesibilidad

-   `prefers-reduced-motion`.
-   Botones de mover y acercar como alternativa al arrastre y la pinza
    en la edición de fotografías.
-   `aria-label` en las muestras de color y en los estados de los
    banderines.
-   Operación completa por teclado de las pestañas y del catálogo.
-   Popups descartables. que el usuario cerró un popup.
-   Tema base cuando no exista temporada activa.
-   Preview de temas mediante parámetros de desarrollo, por ejemplo
    `?tema=...`, sin convertirlos en mecanismo de selección de
    colección.

------------------------------------------------------------------------

# 13. Plan de implementación y épicas

Orden recomendado:

`E0 → E1 → E2 → E3 → E4 → E5 → E6 → E7`

Las dependencias deben respetarse. El agente no debe implementar
simultáneamente cambios estructurales grandes sin completar y validar
sus dependencias.

## E0 · Spikes bloqueantes

### PBI 0.1 --- Auditoría de SVG de Corel

-   Exportar al menos tres diseños reales.
-   Verificar IDs.
-   Verificar clases.
-   Verificar gradientes.
-   Verificar `clipPath`.
-   Verificar imágenes embebidas.
-   Verificar grupos.
-   Verificar máscaras irregulares.
-   Verificar bounding boxes.
-   Verificar nombres duplicados y sufijos numéricos.

**Criterio:** parser capaz de leer los IDs esperados y pruebas con
fixtures reales.

La esfera navideña de prueba puede abrirse en `/navidad-2026` para
validar visualmente el importador y el compositor. Esta ruta es una
integración temprana, no sustituye la auditoría con al menos tres
diseños ni completa la UI de E3.

### PBI 0.2 --- CORS y ancho de banda de imágenes

Comparar imgbb y Supabase Storage.

Validar:

-   CORS.
-   Rasterización mediante canvas.
-   Tiempos en conexión 4G.
-   Comportamiento con imágenes externas.

**Criterio:** decisión documentada y canvas sin contaminación por
imágenes cross-origin.

### PBI 0.3 --- Rasterizado SVG a imagen en móvil

Probar:

-   Sombras.
-   Máscaras.
-   Patrones.
-   Gradientes.
-   Recortes irregulares.
-   Fotografías.
-   Diferentes navegadores.

No utilizar `foreignObject`.

**Criterio:** preview equivalente en Safari iOS y Chrome Android, con
objetivo inferior a 300 ms por banderín.

### PBI 0.4 --- Fuentes

Elegir entre 6 y 10 Google Fonts con licencia OFL.

Validar:

-   Glifos en español.
-   Acentos.
-   Ñ.
-   Signos de apertura.
-   Carga TTF para opentype.

**Criterio:** todos los caracteres soportados y conversión correcta a
paths.

------------------------------------------------------------------------

## E1 · Dominio: plantillas, colecciones y overrides

### PBI 1.1 --- Tipos y esquemas

Implementar o completar:

-   Tipos de plantilla.
-   Tipos de capas.
-   Colecciones.
-   Capacidades comerciales.
-   Máscaras.
-   Overrides.
-   Validadores.

**Criterio:** manifests válidos e inválidos, capas duplicadas, tipos
desconocidos y capacidades incompatibles detectados.

### PBI 1.2 --- Reglas de edición

Definir reglas para:

-   Capas editables.
-   Paletas permitidas.
-   Patrones permitidos.
-   Longitud de texto.
-   Fuentes.
-   Áreas de texto.
-   Máscaras de fotografía.
-   Transformaciones válidas.
-   Escalado.
-   Posición.
-   Requisitos obligatorios.

**Criterio:** tabla de casos por tipo de capacidad.

### PBI 1.3 --- Hash de configuración

Mantener hash estable de:

`templateId@version + overrides`

El orden de las claves no debe afectar el hash.

**Criterio:** mismo input produce mismo hash.

### PBI 1.4 --- Migración y retrocompatibilidad

Migrar configuraciones anteriores:

-   Formato v2.
-   Links compartidos.
-   Estado persistido.
-   Pedidos antiguos.
-   Colección o temporada asociada cuando sea posible.

Los enlaces y el estado persistido de Día de Muertos se conservan solo
si basta con reutilizar el código existente; no se construye una capa de
compatibilidad dedicada. Los pedidos ya guardados no se migran.

**Criterio:** fixtures antiguos y tests existentes continúan
funcionando.

### PBI 1.5 --- Colecciones y pertenencia

Implementar:

-   Modelo de colección.
-   Slug.
-   Resolución por ruta.
-   Relación entre colección y plantillas.
-   Validación de pertenencia.
-   Estado de publicación.

**Criterio:** una plantilla ajena a la colección activa no puede
agregarse a una guirnalda.

------------------------------------------------------------------------

## E2 · Compositor y renderizado

### PBI 2.1 --- Compositor SVG

Implementar:

`render(template, overrides) → string SVG`

Debe aplicar:

-   Colores.
-   Patrones.
-   Texto.
-   Fotografías.
-   Máscaras.
-   Sombras.
-   Orden de capas.

**Criterio:** snapshots por plantilla e IDs sin colisión.

### PBI 2.2 --- Paletas y patrones

Implementar:

-   Colores sólidos.
-   Gradientes.
-   Patrones.
-   Escalado de patrones.
-   Aplicación a capas agrupadas.

**Criterio:** todos los IDs de paleta y patrón resuelven correctamente.

### PBI 2.3 --- Rasterizador y caché

Implementar SVG a bitmap.

Caché LRU por hash.

Invalidación al cambiar overrides.

IndexedDB queda como mejora opcional.

**Criterio:** cache hit no vuelve a renderizar y cambios de overrides
invalidan la entrada correspondiente.

### PBI 2.4 --- Texto a trazos

Reutilizar `opentype.js`.

Generar SVG de corte con texto convertido a `<path>`.

**Criterio:** texto con mismo bounding box que preview y resultado
correcto para caracteres en español, incluida una inicial centrada y
ajustada al área de su plantilla.

### PBI 2.5 --- Máscaras y transformaciones de fotografía

Implementar:

-   Resolución de máscara.
-   Relación entre fotografía y máscara.
-   Posición inicial.
-   Escalado.
-   Límites de movimiento.
-   Ajuste a la forma.
-   Serialización de transformaciones.

**Criterio:** la fotografía nunca deja huecos en la máscara y el
resultado es idéntico entre preview y exportación.

------------------------------------------------------------------------

## E3 · UI móvil

### PBI 3.1 --- Layout principal

Conservar la estructura:

-   Barra superior.
-   Progreso y carrusel.
-   Vista previa grande.
-   Panel inferior.

**Criterio:** pruebas E2E a 375×667 y 390×844.

### PBI 3.2 --- Panel inferior

Implementar bottom sheet.

-   Slide-in.
-   Handle.
-   Minimizar.
-   Restaurar.
-   Scroll interno.
-   Gestos sin conflicto.
-   `touch-action`.
-   `prefers-reduced-motion`.

**Criterio:** no tapa innecesariamente la vista previa y funciona
correctamente con teclado virtual.

### PBI 3.3 --- TabList dinámico

Implementar Fluent UI v9 `TabList`.

Pestañas:

-   Diseño.
-   Color.
-   Patrón.
-   Texto.
-   Foto.

La interfaz se genera a partir de las capacidades declaradas por el
manifest.

No mostrar opciones no disponibles.

**Criterio:** cada plantilla muestra exactamente las pestañas que le
corresponden.

### PBI 3.4 --- Catálogo de diseños

Implementar selección de diseños dentro del panel inferior.

-   Tarjetas visuales.
-   Nombre.
-   Miniatura.
-   Indicadores de personalización.
-   Filtrado por colección.
-   Selección y cambio de plantilla.

**Criterio:** el catálogo nunca muestra diseños de otras colecciones.

### PBI 3.5 --- Editor de texto

Implementar:

-   Input.
-   Fuente.
-   Color, si está permitido.
-   Alineación.
-   Validación.
-   Longitud máxima.
-   Modo de inicial con una letra, mayúscula, validación y ajuste
    automático al área guía.
-   Integración con `visualViewport`.
-   Preview en vivo.

**Criterio:** el teclado no oculta el contenido necesario ni provoca
pérdida de foco.

### PBI 3.6 --- Editor de fotografía

Implementar:

-   Subida.
-   Formatos admitidos: JPEG, PNG y WebP, que se conservan sin
    recomprimir. El input declara `accept="image/jpeg,image/png,image/webp"`
    para que iOS convierta HEIC a JPEG automáticamente al elegir desde
    la galería.
-   Si llega un archivo en otro formato (p. ej. HEIC desde
    «Archivos» o escritorio): mostrar un mensaje amable pidiendo
    JPG o PNG. Conversión en cliente con lazy load (p. ej. `heic-to`)
    solo si el spike E0 demuestra que hace falta.
-   Respetar la orientación EXIF al generar la versión de edición.
-   Versión de edición reducida (~1600 px de lado largo) para el editor.
-   Conservación de la original para la subida al enviar.
-   Movimiento por arrastre.
-   Escalado mediante pinza.
-   Handles de selección.
-   Máscara fija.
-   Ajuste a la forma.
-   Restablecimiento.
-   Sugerencia de calidad.

La reducción a ~1600 px aplica solo al editor (rendimiento en móvil). La
calidad de impresión se mide sobre la original. Las transformaciones se
guardan en coordenadas independientes de la resolución, para que
funcionen igual con la versión de edición y con la original.

**Criterio:** la transformación cubre la máscara y no hay bloqueos por
baja resolución.

### PBI 3.7 --- Carrusel con previews

Reemplazar el renderizado anterior por imágenes cacheadas.

-   Placeholder.
-   Carga progresiva.
-   Indicador de banderín activo.
-   Estado vacío.
-   Estado configurado.
-   Estado incompleto.

**Criterio:** sin parpadeos y con navegación fluida.

### PBI 3.8 --- Onboarding del editor

Actualizar `OnboardingProvider`.

Explicar:

-   Seleccionar diseños.
-   Personalizar colores.
-   Subir y acomodar fotos.
-   Editar texto.
-   Revisar la guirnalda.

El tutorial debe poder repetirse desde ayuda.

No introducir conceptos técnicos como capas, máscaras o manifests en la
experiencia del cliente.

### PBI 3.9 --- Borrador local y modal de continuación

-   Borrador por colección en localStorage (`draft:<slug>`).
-   Fotografías en IndexedDB (`local:<photoId>`).
-   Modal «Continuar / Empezar de nuevo» al entrar a una colección con
    borrador.
-   Tolerancia a fotos locales faltantes.

**Criterio:** recargar el navegador restaura el borrador de la colección
activa sin mezclar borradores de otras colecciones.

------------------------------------------------------------------------

## E4 · Backend y pedidos

### PBI 4.1 --- Esquema y RLS

Implementar tablas y funciones de pedidos.

**Criterio:** cliente anónimo no puede listar, editar ni borrar pedidos.

### PBI 4.1b --- Antiabuso

Implementar Turnstile, rate limit, límites y limpieza de huérfanos.

**Criterio:** sin token CAPTCHA se rechaza la operación; al superar
límites se devuelve 429.

### PBI 4.2 --- Subida de fotografías

-   Subida de la foto original (sin reducir a 1600 px).
-   Límite de tamaño de archivo como constante configurable
    (el valor actual de 3 MB del repositorio de pedidos debe subirse;
    definir con el plan de Storage, p. ej. 10–15 MB).
-   Subida a Storage.
-   Persistencia de URL.
-   Reintentos.
-   Mensajes claros de error.
-   Validación de tipo (solo JPEG, PNG y WebP, sin recomprimir) y tamaño.

**Criterio:** fallo de red recuperable sin perder toda la configuración.

### PBI 4.3 --- Guardar y cargar pedido

Implementar `orderId` en URL y recuperación desde DB, con clave de
idempotencia para evitar pedidos duplicados al reintentar el envío.

**Criterio:** round-trip guardar → cargar produce el mismo resultado.

### PBI 4.4 --- Exportación

ZIP con:

-   SVG compuesto.
-   SVG de corte.
-   Fotografías.
-   `order.json`.

**Criterio:** validar todos los archivos y las versiones de plantilla.

### PBI 4.4b --- Vista de pedido y modo taller

-   Ruta `/<slug>/pedido/<orderId>` de solo lectura.
-   Supabase Auth para el dueño y control de acceso al modo taller
    (la descarga no debe depender solo de ocultar botones en la UI).
-   Descarga de SVG compuesto con fotos, SVG de corte y ZIP.
-   Validar resolución de impresión de las fotos.

**Criterio:** un usuario sin sesión ve el pedido pero no puede descargar
archivos de producción; con sesión, el SVG descargado contiene las
fotos y el texto a trazos.

### PBI 4.5 --- Límites

Definir:

-   Cuotas.
-   Tamaño máximo.
-   Limpieza de fotos huérfanas.
-   Políticas de retención.

------------------------------------------------------------------------

## E5 · Pipeline de contenido (estático)

### PBI 5.1 --- CLI de ingesta

Implementar:

`bun run content:ingest <svg>`

Validar convención, procesar SVG, generar manifest y miniatura.

**Criterio:** fixtures válidos e inválidos con mensajes claros.

### PBI 5.2 --- Catálogo estático

Cargar colecciones y plantillas desde `templates/` con lazy load por
colección.

**Criterio:** una colección nueva se publica con el deploy y los
pedidos anteriores siguen renderizando con su versión.

(Catálogo remoto sin deploy: fase futura, fuera de esta iteración.)

### PBI 5.3 --- Publicación

GitHub Action para validar y publicar contenido.

**Criterio:** falla cuando un SVG viola la convención.

### PBI 5.4 --- Inmutabilidad

Versionar plantillas como `id@version`.

**Criterio:** pedidos anteriores siguen renderizando con su versión.

------------------------------------------------------------------------

## E6 · Temas y temporadas

### PBI 6.1 --- Modelo

Implementar `season.json` con:

-   Fechas.
-   Tokens Fluent.
-   Banner.
-   Popup.
-   Loader.
-   Colecciones asociadas.

**Criterio:** resolución por fecha con zona horaria México.

### PBI 6.2 --- Aplicación de tema

Aplicar tokens Fluent y recursos temáticos.

-   Lazy load.
-   Banner.
-   Popup.
-   Loader.
-   Fallback al tema base.

**Criterio:** sin temporada activa, la aplicación funciona con el tema
base.

### PBI 6.3 --- Colecciones por ruta

Implementar rutas de colección.

Ejemplo:

`/navidad-2026`

La ruta debe resolver la colección y filtrar los diseños disponibles.

**Criterio:** rutas válidas e inválidas, colección no publicada y diseño
perteneciente a otra colección cubiertos por tests.

### PBI 6.4 --- Accesibilidad

-   `prefers-reduced-motion`.
-   Popups descartables.
-   Persistencia de cierre.
-   Navegación accesible.
-   Estados visuales claros.

------------------------------------------------------------------------

## E7 · Cierre y calidad

Actualizar:

-   `docs/ARCHITECTURE.md`.
-   Documentación de dominio.
-   Convenciones de contenido.
-   Modelo de colecciones.
-   Modelo de capacidades.
-   Arquitectura del compositor.
-   Reglas de edición.
-   Exportación.
-   Pipeline de publicación.

Regenerar grafo:

``` bash
bun run graph
bun run graph:check
```

Revisar reglas de capas.

El dominio debe permanecer independiente de React.

Realizar pruebas de rendimiento en dispositivos móviles de gama baja.

------------------------------------------------------------------------

# 14. Riesgos abiertos

1.  Compatibilidad de IDs y gradientes generados por CorelDRAW.
2.  Nombres duplicados y sufijos numéricos automáticos.
3.  Compatibilidad de máscaras SVG irregulares.
4.  Rendimiento de rasterizado en dispositivos móviles.
5.  CORS y retención de fotografías.
6.  Costos de egress de Supabase Storage.
7.  Conversión de fuentes a trazos.
8.  Persistencia de transformaciones de fotografía.
9.  Compatibilidad de pedidos antiguos con plantillas versionadas.
10. Experiencia de teclado virtual en edición de texto.
11. Gestos táctiles del editor y del carrusel.

## 14.1 Pendientes priorizados para pruebas reales y cierre

Las pruebas internas con SVG de Corel pueden comenzar de forma incremental
en cuanto cada diseño esté importado; no equivalen a autorizar pedidos
reales ni sustituyen las pruebas de producción de extremo a extremo.

1.  **Preparar e importar contenido:** exportar y revisar al menos tres
    SVG representativos, sus capas, medidas, máscaras y guías; registrar
    diseños, fuentes, opciones y versiones. Verificar los resultados
    visualmente y detectar errores de importación.
2.  **Completar personalización:** implementar texto de nombre, frase e
    inicial; leer áreas inclinadas de Corel; usar métricas reales,
    validar límites y comprobar equivalencia entre vista previa y
    trazos. Integrar patrones repetibles, escarcha y compatibilidades
    entre opciones de cada diseño.
3.  **Terminar la experiencia del cliente:** rutas y catálogo por
    colección; borrador independiente con recuperación y fotos locales;
    controles, avisos y accesibilidad en escritorio y móvil.
4.  **Completar pedidos y taller:** subida de fotos originales,
    retención y eliminación a los 20 días, creación idempotente del
    pedido, enlace de revisión, manejo de fotos caducadas y descarga de
    archivos de producción con fotos y texto a trazos.
5.  **Cerrar calidad y publicación:** automatizar la ingesta y
    validación de SVG, probar colecciones y pedidos versionados,
    exportaciones, seguridad, accesibilidad y rendimiento en móviles;
    actualizar la documentación y ejecutar los chequeos del proyecto.

La integración y las pruebas de cada diseño deben confirmar también
que el resultado exportado conserva las dimensiones físicas necesarias
para imprimir y cortar.

------------------------------------------------------------------------

# 15. Criterios generales de aceptación

El refactor no se considera terminado hasta que:

-   La aplicación permita entrar a una colección mediante su ruta.
-   El catálogo esté limitado a la colección activa.
-   Se puedan seleccionar diseños diferentes para los 10 banderines.
-   Los banderines puedan repetirse.
-   Cada plantilla muestre únicamente sus opciones de personalización.
-   El cliente no pueda modificar capas fijas ni máscaras.
-   Las fotografías puedan moverse y escalarse dentro de máscaras
    predefinidas.
-   El texto respete los límites de su plantilla.
-   La inicial, si el diseño la ofrece, sea una sola letra centrada y
    ajustada al área, con resultado equivalente en el archivo de corte.
-   La vista previa y la exportación produzcan resultados equivalentes.
-   Los pedidos se puedan guardar y recuperar.
-   Los pedidos antiguos sigan funcionando.
-   El ZIP contenga todos los archivos esperados.
-   La aplicación funcione correctamente en móviles.
-   El onboarding y la ayuda expliquen las nuevas interacciones.
-   Las pruebas de dominio, servicios y E2E estén aprobadas.

------------------------------------------------------------------------

# 16. Instrucciones para el agente de desarrollo

Este documento define el objetivo del refactor, las decisiones de
producto y las épicas de implementación.

No se debe interpretar como autorización para realizar todos los cambios
simultáneamente.

## Forma de trabajo

1.  Auditar el estado actual del repositorio.
2.  Identificar qué partes del plan original ya están implementadas.
3.  Comparar el estado actual con este documento.
4.  Identificar incompatibilidades y dependencias.
5.  Proponer un plan de migración incremental.
6.  Esperar aprobación antes de ejecutar cambios estructurales
    importantes.
7.  Implementar por PBI.
8.  Ejecutar las pruebas correspondientes.
9.  Documentar decisiones técnicas que no estén definidas.

## Restricciones

-   No reescribir módulos funcionales sin justificarlo.
-   Compatibilidad con links existentes: solo con esfuerzo bajo (sin
    capa dedicada).
-   No introducir un editor gráfico libre.
-   No duplicar la lógica del compositor.
-   No trasladar reglas del dominio a componentes React.
-   No permitir que la interfaz seleccione plantillas fuera de la
    colección activa.
-   No asumir que todas las máscaras son rectangulares.
-   No asumir que todas las plantillas tienen las mismas opciones.
-   No exponer capas técnicas al cliente.
-   No implementar controles de edición que el negocio no haya
    autorizado.

## Primera tarea solicitada

Comenzar exclusivamente con una **auditoría del repositorio y del estado
de implementación**.

El resultado debe incluir:

1.  Arquitectura actual.
2.  Funcionalidades ya implementadas.
3.  PBIs completos, parciales y pendientes.
4.  Archivos y módulos afectados.
5.  Incompatibilidades con el nuevo plan.
6.  Riesgos técnicos.
7.  Propuesta de orden de implementación.
8.  Pruebas que deben conservarse.
9.  Decisiones que requieren confirmación.

No comenzar el refactor hasta presentar esta auditoría y recibir
aprobación.

------------------------------------------------------------------------

**Principio rector:** la aplicación debe hacer que personalizar un
producto prediseñado sea sencillo para el cliente, mientras mantiene el
control técnico del diseño, las capas, las máscaras y los archivos de
producción en manos del negocio.
