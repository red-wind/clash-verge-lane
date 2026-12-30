# Clash Verge Lane

[**Baixar Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**Baixar versão de teste para Mac com Intel (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [Guia de instalação](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane é uma versão não oficial do [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) que usa o núcleo [Mihomo](https://github.com/MetaCubeX/mihomo).

Extraia todo o conteúdo do ZIP. Encerre o Clash Verge pela área de notificação e execute `clash-verge.exe`. Esta versão não tem assinatura digital. As atualizações são manuais.

O Lane salva as configurações separadamente em `%APPDATA%\io.clashverge.lane`. As portas, o serviço e o TUN são compartilhados com outros clientes.

## Aplicativos e intranet

Em **Início → Modo de proxy**, selecione **Regra**. Abra **Rotas por aplicativo**, marque **Usar proxy só nos aplicativos selecionados** e adicione os processos.

Por padrão, os aplicativos selecionados seguem as regras da assinatura, inclusive as de acesso direto à intranet e de rejeição. Só é possível trocar o grupo em regras exclusivas de proxy. Grupos mistos e regras de processo permanecem inalterados. Os demais processos, inclusive os desconhecidos, usam conexão direta. Aplique as mudanças e reconecte os aplicativos. O TUN é opcional.

## Acompanhar o consumo

**Tráfego** mostra o consumo por aplicativo e saída real enquanto a janela principal estiver aberta. Conexões breves podem ficar de fora. O **Histórico local** é opcional.

## Testar um site

Em **Teste → Resposta do site**, clique em **Definir destino** no cartão de `x.com`. Em **Proxies**, veja `latência normal | resposta via nó`. Clique no valor à direita para testar. O teste manual consome dados, não mede a largura de banda nem garante acesso. Os resultados permanecem ao trocar de página.

[Código-fonte](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · **Português** · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
