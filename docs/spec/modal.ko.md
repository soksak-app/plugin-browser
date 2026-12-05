# 주소와 모달

[English](modal.md)

브라우저는 core의 plugin category `web`을 제공한다(core `docs/spec/plugins.md#plugin-categories`). `plugin.json`은 `categories`에
`web`을 나열하고, 문자열 `url`을 가진 `surface.params`와 `surface.presentations` `["tab", "modal"]`을 선언한다. 그래서 core는 주소를
브라우저 탭이나 창 위의 모달로 열고(core `docs/spec/plugins.md#presentations`), `sok open`은 터미널의 프로그램이 여는 주소를 여기서
연다(core `docs/spec/cli.md#opening-an-address`).

## parameter url

주소가 연 탭이나 모달은 절대 `http` 또는 `https` 주소인 parameter `url`로 시작한다. View는 tab state에 저장된 주소, parameter `url`,
설정 `home`의 순서로 열고, source `restored`, `params`, `home`으로 `plugin.browser.start`를 기록한다. `http`나 `https` 주소가 아닌
parameter `url`은 view의 시작에서 `the parameter url of browser tab <surface> is no http or https address: <value>`로 거부된다.
parameter는 탭이 열린 주소이고, 페이지가 다른 곳으로 가도 그대로다. 페이지가 도착한 주소는 tab state가 지킨다.

## 모달

start value `dialog`의 이름이 `@modal`인 view가 모달이다. Core가 머리, 탭으로 열기, 다른 자리, 닫기를 가진 틀을 그리고, 브라우저
페이지는 탭에서처럼 머리 아래에 주소 막대와 문서를 그린다.

로그인을 위해 주소를 여는 프로그램은 페이지가 이 컴퓨터의 callback 주소로 돌아오기를 기다린다. 모달의 페이지는 문서 상태가 로드를
마치고 오류 없이 loopback host `127.0.0.1`, `localhost`, `[::1]`의 `http` 주소를 보이고, 그 origin이 parameter `url`의 origin이 아닐 때
끝난다. 연 주소의 origin을 빼므로, 로컬 서버처럼 loopback host에서 제공되는 로그인 페이지는 자기 주소에서 끝나지 않는다. 끝난 모달은
주소 막대 아래에 `완료되었습니다. 3초 뒤에 닫습니다.`와 버튼 열어 두기를 가진 줄(element `browser.modal.done`)을 보이고, 주소와 함께
`plugin.browser.modal.done`을 기록하며, 3초 뒤 `runtime.dialog.close`로 스스로 닫고 `plugin.browser.modal.close`를 기록한다. 열어
두기는 `browser.modal.keep`을 실행해 닫기를 취소하고 `완료되었습니다.`만 남기며 `true`로 답한다. 기다리는 닫기가 없으면 `false`로
답한다. 모달은 한 번만 끝나고, 탭은 끝나지 않는다.

이유: 사람은 모달이 닫히기 전에 흐름이 끝난 것을 보고, callback이 보이는 페이지를 그동안 읽을 수 있다. 페이지가 callback에 이르기
전에는 사람이 아직 필요로 할 수 있으므로 모달이 닫히지 않으며, 머리의 닫기는 언제든 모달을 닫는다.
