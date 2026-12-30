# Components in the Windows x64 release

Clash Verge Lane 0.1.0 (2026-12-30) adds per-app routing, traffic analysis and site response tests to [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev). The application source for each published build is the commit in `LANE_REVISION`. See the [0.1.0 source](https://github.com/red-wind/clash-verge-lane/tree/lane-0.1.0), [build notes](https://github.com/red-wind/clash-verge-lane/blob/lane-0.1.0/docs/lane/maintenance.md) and [GPL-3.0-only license](https://github.com/red-wind/clash-verge-lane/blob/lane-0.1.0/LICENSE).

| File | Source |
| --- | --- |
| `verge-mihomo.exe` | [Mihomo v1.19.35](https://github.com/MetaCubeX/mihomo/tree/v1.19.35), [Windows amd64 v2](https://github.com/MetaCubeX/mihomo/releases/tag/v1.19.35) |
| `clash-verge-service*.exe` | [Clash Verge Service IPC v2.8.2](https://github.com/clash-verge-rev/clash-verge-service-ipc/tree/v2.8.2), [Windows x86_64 MSVC](https://github.com/clash-verge-rev/clash-verge-service-ipc/releases/tag/v2.8.2) |
| `enableLoopback.exe` | [Kuingsmile/uwp-tool](https://github.com/Kuingsmile/uwp-tool/releases/tag/latest) |
| `Country.mmdb`, `ASN.mmdb`, `geoip.dat`, `geosite.dat` | [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat/releases/tag/latest) |

This product includes GeoLite2 data created by MaxMind, available from [MaxMind](https://www.maxmind.com/).

## SHA-256 of bundled resources

The data files and loopback utility use moving release tags. Compare the extracted files with these hashes to identify the versions in this release.

```text
397f7c0549849a70463779c0710aa17c098ab705d98d0231f97e4cf4127a88c8  ASN.mmdb
913f889640a12fc4c2e7649c8861a394ba7148bca73fde8cf51262b10cc2f62b  clash-verge-service-install.exe
c131c8a4b35a2ff3f7483e5e7bb4b606a686a1da6de0c243c50dfa9922d11daf  clash-verge-service-uninstall.exe
25790f77727c800a5b1311ca9fcbe45bf1bb06157d6108a8f7ffaab0416f5f6e  clash-verge-service.exe
fded1433834a974a398e7c8f2841246df152badbbb69264e4c14b24b98a63a66  Country.mmdb
f0c328376bd5ae0ef3b0eb19ac1f343c24a9abfe7bc1008d3b2f6ef3573d04d1  enableLoopback.exe
ee2eef2e340ee28729eb2a81929e20fc4662a98151f893f1a04bf4b275606ffc  geoip.dat
bec00d6af03846c07318a7c362887d69d08530c4ea14979049138381d24c8ece  geosite.dat
ab30f18dbe4daa7923ce119287e6493c190a63eb18ca12ecbc00ab2549ae7a89  verge-mihomo.exe
```
