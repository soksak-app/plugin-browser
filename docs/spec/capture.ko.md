# 캡처

[English](capture.md)

명령 `browser.capture`는 브라우저 표면의 문서 영역을 PNG 이미지로 저장한다. 이 문서는 정지 모드를 정의한다. 연속 모드와 스크롤 모드는 해당 항목이 실행될 때 정의한다.

## 정지

`browser.capture`는 `{mode: "still"}`을 받고 `{path}`를 반환한다. `{path}`는 영역 뷰포트를 담은 PNG 파일 한 장의 경로다.

- 이미지는 composition이 보고하는 영역 사각형으로 잘라낸 영역 뷰포트이며, 장치 픽셀로 찍는다.
- 호스트는 파일을 `<config-dir>/logs/captures/` 아래에 쓴다. 요청자가 파일을 옮기거나 지운다. 진단 빌드의 정지 캡처와 같다.
- 플러그인은 캡처 논리를 갖지 않는다. 이미지는 core의 문서 영역 캡처 조작에서 온다.
- `browser.location`이 주소를 보고하지 않는 동안 명령은 오류 `empty document`로 실패한다.
