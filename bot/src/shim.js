// 사이트용 ko.js·notes-ko.js 는 window.KO 에 붙는다. Worker 에는 window 가 없으므로 전역 객체를 대신 쓴다.
globalThis.window ??= globalThis;
