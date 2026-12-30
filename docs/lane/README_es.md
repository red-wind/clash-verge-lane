# Clash Verge Lane

[**Descargar Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**Descargar la versión de prueba para Mac con Intel (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [Guía de instalación](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane es una versión no oficial de [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) que utiliza el núcleo [Mihomo](https://github.com/MetaCubeX/mihomo).

Descomprime el ZIP completo. Cierra Clash Verge desde el área de notificación y ejecuta `clash-verge.exe`. Esta versión no lleva firma digital. Las actualizaciones son manuales.

Lane guarda su configuración por separado en `%APPDATA%\io.clashverge.lane`. Los puertos, el servicio y TUN se comparten con otros clientes.

## Aplicaciones y red local

En **Hogar → Modo de proxy**, selecciona **Modo de reglas**. En **Rutas por aplicación**, activa **Usar proxy solo en las aplicaciones elegidas** y añade los procesos.

Por defecto, las aplicaciones elegidas siguen las reglas de la suscripción, incluidos el acceso directo a la intranet y los bloqueos. Puedes cambiar de grupo cuando la regla solo admite proxies. Los grupos mixtos y las reglas de proceso se conservan. Los demás procesos, incluidos los desconocidos, se conectan directamente. Aplica los cambios y vuelve a conectar las aplicaciones. TUN es opcional.

## Consumo

**Tráfico** muestra el consumo por aplicación y salida real mientras la ventana principal esté abierta. Pueden omitirse conexiones breves. El **Historial local** es opcional.

## Probar un sitio

En **Descubrir → Respuesta del sitio**, pulsa **Elegir destino** en `x.com`. En **Proxies** verás `latencia habitual | respuesta a través del nodo`. Pulsa el valor de la derecha. La prueba manual consume datos, no mide el ancho de banda ni garantiza el acceso. Los resultados se conservan al cambiar de página.

[Código fuente](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · **Español** · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
