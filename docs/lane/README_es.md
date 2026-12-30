# Clash Verge Lane

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · **Español** · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)

Clash Verge Lane es una variante comunitaria no oficial de [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) para Windows x64 que usa [Mihomo](https://github.com/MetaCubeX/mihomo).

## Descarga e inicio

Descarga el archivo terminado en `windows-x64.zip` desde [GitHub Releases](https://github.com/red-wind/clash-verge-lane/releases) y descomprímelo. Cierra los demás clientes de proxy antes de ejecutar `clash-verge.exe`. Esta versión preliminar no tiene firma digital y se actualiza manualmente.

Lane guarda su configuración por separado en `%APPDATA%\io.clashverge.lane`. Los puertos, el servicio y TUN se comparten con otros clientes.

## Aplicaciones y red local

En **Hogar → Modo de proxy**, selecciona **Modo de reglas**. En **Rutas por aplicación**, activa **Usar proxy solo en las aplicaciones elegidas** y añade los procesos.

Por defecto, las aplicaciones elegidas siguen las reglas de la suscripción, incluidos el acceso directo a la intranet y los bloqueos. Puedes cambiar de grupo cuando la regla solo admite proxies. Los grupos mixtos y las reglas de proceso se conservan. Los demás procesos, incluidos los desconocidos, se conectan directamente. Aplica los cambios y vuelve a conectar las aplicaciones. TUN es opcional.

## Consumo

**Tráfico** muestra el consumo por aplicación y salida real mientras la ventana principal esté abierta. Pueden omitirse conexiones breves. El **Historial local** es opcional.

## Probar un sitio

En **Descubrir → Respuesta del sitio**, pulsa **Elegir destino** en `x.com`. En **Proxies** verás `latencia habitual | respuesta a través del nodo`. Pulsa el valor de la derecha. La prueba manual consume datos, no mide el ancho de banda ni garantiza el acceso. Los resultados se conservan al cambiar de página.

---

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) · [#8582](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) · [#8108](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) · [#8175](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) · [#9021](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) · [GPL-3.0](../../LICENSE)
