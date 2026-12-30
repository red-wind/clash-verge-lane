# Clash Verge Lane

[**다운로드 Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**Intel Mac 테스트 버전 다운로드 (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [설치 안내](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane은 [Mihomo](https://github.com/MetaCubeX/mihomo) 코어를 사용하는 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)의 비공식 포크입니다.

ZIP 파일을 모두 압축 해제하세요. 시스템 트레이에서 Clash Verge를 종료하고 `clash-verge.exe`를 실행하세요. 이 버전에는 디지털 서명이 없습니다. 업데이트는 수동으로 진행하세요.

Lane은 설정을 `%APPDATA%\io.clashverge.lane`에 별도로 저장합니다. 포트, Windows 서비스, TUN은 다른 클라이언트와 공유합니다.

## 앱을 선택하고 내부망 연결 유지하기

**홈 → 프록시 모드**에서 **규칙**을 선택하세요. **앱별 라우팅**에서 **선택한 앱만 프록시 사용**을 누르고 `chrome.exe`를 추가합니다. 선택하지 않은 앱과 식별되지 않은 프로세스는 직접 연결됩니다.

기본적으로 Chrome은 구독 프로필의 규칙을 따릅니다. 예를 들어 `192.168.1.15:6363`이 `DIRECT` 규칙에 해당하면 그룹을 지정해도 직접 연결됩니다. 일반 규칙에 따라 프록시 사용이 확실할 때만 지정한 그룹을 시도합니다. 혼합 그룹과 기존 프로세스 규칙은 그대로 유지됩니다.

**저장 후 적용**을 누르고 Chrome을 다시 연결하세요. Clash를 거치지 않는 트래픽도 처리하려면 TUN을 켤 수 있습니다.

## 앱별 트래픽 확인하기

**트래픽**에서 기간을 선택하면 앱과 실제 연결 경로별 사용량을 확인할 수 있습니다. 기본 창이 열리면 기록이 시작됩니다. 로컬 기록 보관은 선택 사항이며 짧은 연결은 집계에서 빠질 수 있습니다.

## 사이트 응답 시간 측정하기

**프록시 → 사이트 테스트**를 켜고 `x.com`을 저장하세요. 노드마다 `기본 지연 시간 | 노드 경유 응답 시간` 순서로 표시됩니다. 오른쪽 수치를 누르면 해당 노드를, 지구본 아이콘을 누르면 그룹 전체를 테스트합니다. 다른 페이지로 이동해도 결과는 유지됩니다.

수동 테스트에는 소량의 데이터가 사용됩니다. 응답 시간으로 대역폭을 알 수 없으며, 응답이 와도 실제 서비스 이용이 가능하다는 보장은 없습니다.

[소스 코드](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · **한국어** · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
