# Clash Verge Lane 0.2.0 components

| Build | Source | Build log |
| --- | --- | --- |
| Windows x64 | [18cf7e76](https://github.com/red-wind/clash-verge-lane/tree/18cf7e767a195d91766d0b5e2cd38aba5f981cfa) | [Windows job](https://github.com/red-wind/clash-verge-lane/actions/runs/52732242673/job/163204397553) |
| Intel Mac preview | [71e09f9d](https://github.com/red-wind/clash-verge-lane/tree/71e09f9d220a73cf1850f3579ef3c6b9c76a6b77) | [macOS job](https://github.com/red-wind/clash-verge-lane/actions/runs/52728577083/job/163192017871) |

The [release](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) includes the SHA-256 file for each download. The Mac preview predates the Windows release commit. Check `LANE_REVISION` in the extracted Windows folder or in `Clash Verge Lane.app/Contents/Resources/resources` on macOS.

## Bundled software

- [Mihomo v1.19.36](https://github.com/MetaCubeX/mihomo/tree/v1.19.36) — [release assets](https://github.com/MetaCubeX/mihomo/releases/tag/v1.19.36) for `windows-amd64-v2` and `darwin-amd64-v2-go122`.
- [Clash Verge Service IPC v2.8.2](https://github.com/clash-verge-rev/clash-verge-service-ipc/tree/v2.8.2) — [release assets](https://github.com/clash-verge-rev/clash-verge-service-ipc/releases/tag/v2.8.2) for `x86_64-pc-windows-msvc` and `x86_64-apple-darwin`.
- [Kuingsmile/uwp-tool](https://github.com/Kuingsmile/uwp-tool/releases/tag/latest) supplies `enableLoopback.exe` on Windows.
- [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat/releases/tag/latest) supplies the routing databases. This product includes GeoLite2 data created by MaxMind, available from [MaxMind](https://www.maxmind.com/).

[Build instructions](maintenance.md) · [GPL-3.0-only](../../LICENSE) · [Components in 0.1.0](https://github.com/red-wind/clash-verge-lane/blob/lane-0.1.0/docs/lane/components.md)

## SHA-256 of bundled files

### Windows x64

```text
397f7c0549849a70463779c0710aa17c098ab705d98d0231f97e4cf4127a88c8  ASN.mmdb
fded1433834a974a398e7c8f2841246df152badbbb69264e4c14b24b98a63a66  Country.mmdb
913f889640a12fc4c2e7649c8861a394ba7148bca73fde8cf51262b10cc2f62b  clash-verge-service-install.exe
c131c8a4b35a2ff3f7483e5e7bb4b606a686a1da6de0c243c50dfa9922d11daf  clash-verge-service-uninstall.exe
25790f77727c800a5b1311ca9fcbe45bf1bb06157d6108a8f7ffaab0416f5f6e  clash-verge-service.exe
f0c328376bd5ae0ef3b0eb19ac1f343c24a9abfe7bc1008d3b2f6ef3573d04d1  enableLoopback.exe
ee2eef2e340ee28729eb2a81929e20fc4662a98151f893f1a04bf4b275606ffc  geoip.dat
bec00d6af03846c07318a7c362887d69d08530c4ea14979049138381d24c8ece  geosite.dat
af1e0975c96a906ac2d8912be9fcec479a2ef8a23634766bf81420fb4824be3e  verge-mihomo.exe
```

### Intel Mac preview

```text
397f7c0549849a70463779c0710aa17c098ab705d98d0231f97e4cf4127a88c8  ASN.mmdb
fded1433834a974a398e7c8f2841246df152badbbb69264e4c14b24b98a63a66  Country.mmdb
2a37b937be664ab77b1f87d08700cfb4d5fb76ba5f6a41f013f71705a1cfe354  clash-verge-service
736999b6c2944576a941631bc79fcd85aca1edb69ba1c972f025fede9a4af4eb  clash-verge-service-install
eb5802b672b9a0df75036b900f66ad159977c13360ebffb8a13605156658de4c  clash-verge-service-uninstall
ee2eef2e340ee28729eb2a81929e20fc4662a98151f893f1a04bf4b275606ffc  geoip.dat
bec00d6af03846c07318a7c362887d69d08530c4ea14979049138381d24c8ece  geosite.dat
3600adbf7277ae5fa5619f5cbcae062e78e1c79f04713e880379dbc98a09ee9c  set_dns.sh
c2a6d8ab24d7b91530c6b90416881e924a124c88ef89bb60a0580e91e0fff998  unset_dns.sh
3ab7a721432e81ce78257b18574059f2e89cc0e5b99b8a8c92e412bca3900d70  verge-mihomo
```
