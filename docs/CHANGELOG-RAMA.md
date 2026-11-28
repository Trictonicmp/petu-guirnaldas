# Cambios de la rama: configurador por capas y pedidos

Resumen para el PR de `feature/layered-banderines` hacia `main`.

## Resumen

Se refactoriza el configurador para trabajar con colecciones y diseños por capas. Se incorpora la colección de Navidad 2026 y se conecta su flujo de pedidos con Supabase, conservando el editor anterior de Día de Muertos.

## Cambios principales

### Colecciones y editor

- Rutas independientes para Navidad y Día de Muertos, con compatibilidad para enlaces anteriores.
- Editor por capas para elegir diseños, colores, patrones, texto y fotografías según las opciones de cada plantilla.
- Catálogo navideño, importación de diseños SVG, fuentes y herramientas para validar y registrar diseños.
- Vistas previas y carrusel de diez posiciones, con acciones de duplicar y eliminar.
- Identidad visual, textos, ayuda y tutorial adaptados a cada colección.
- Persistencia local del borrador; los originales de fotos y sus vistas de edición se guardan en IndexedDB.

### Pedidos

- Envío de pedidos de Navidad con verificación hCaptcha, carga individual de originales de hasta 15 MiB y confirmación idempotente.
- El borrador se conserva ante errores y después de guardar. Los reintentos del mismo contenido reutilizan la sesión.
- Mensaje de WhatsApp con enlace a una vista de pedido de solo lectura.
- La vista recupera los diseños y fotos disponibles y avisa cuando faltan fotografías.
- En la vista del pedido, Ctrl+S/Cmd+S genera un ZIP con un SVG por banderín, fotos originales incrustadas y texto convertido a curvas.
- El teléfono de WhatsApp se configura mediante `VITE_WHATSAPP_PHONE`; `start-order` admite tokens hCaptcha largos dentro del límite de 16 KiB.
- Migraciones y Edge Functions para iniciar, consultar y confirmar pedidos, subir fotos y coordinar su limpieza.
- Catálogo del backend generado a partir de los diseños para validar plantillas y opciones en el servidor.

### Infraestructura

- Variables públicas de Supabase y hCaptcha para el frontend; secretos de servidor en Supabase.
- Reescritura de rutas en Vercel para abrir directamente enlaces de pedidos.
- Documentación de arquitectura, catálogo y configuración del backend.

## Validación realizada

- `bun test`: 161 pruebas aprobadas.
- `bun run build`: compilación correcta.
- `bun run backend:bundle`: catálogo comprobado y bundle generado.
- Verificación en navegador con servicios simulados: envío con foto, reintento tras error, conservación del borrador, recuperación y generación del ZIP. El usuario confirmó la descarga y apertura del archivo.

El usuario confirmó un envío y la vista previa en producción. `bun run graph` y `bun run graph:check` no están disponibles en los scripts actuales.

## Antes de publicar

- Confirmar las variables públicas de Vercel, incluido `VITE_WHATSAPP_PHONE`, y que `APP_ORIGIN` en Supabase coincida con el dominio desde el que se probará.
- Redesplegar la Edge Function `start-order` para aplicar el ajuste de tokens largos de hCaptcha.
- Revisar los archivos `.env` y `supabase/.temp/` que ya aparecen versionados en el diff de la rama antes de abrir o fusionar el PR; no deben publicarse secretos ni configuración temporal.

## Pendientes y limitaciones

- Programar y supervisar `cleanup-order-photos`: sin programación no se eliminan automáticamente las fotos a los 20 días.
- Los accesos anónimos anteriores siguen activos y permiten escrituras sin hCaptcha; acordar su cierre cuando se haya validado el nuevo flujo.
- Probar cargas reales de 15 MiB y reintentos en redes móviles. Las subidas actuales no son reanudables.
- Las fotos son accesibles a quien conozca su URL. La validación comprueba tipo, tamaño y firma, pero no garantiza que la imagen esté completa.
- Aún no se conservan versiones históricas de plantillas y SVG para reconstruir pedidos antiguos tras cambios de catálogo.
- Comprobar en CorelDRAW máscaras, orientación de fotos, curvas y medidas, y realizar una prueba física antes de producir.
- Cualquier persona con el enlace del pedido puede usar el atajo de exportación; no hay autenticación de taller.
