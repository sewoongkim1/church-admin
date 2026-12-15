// 문자 보내기 — 화면에 보이는 글(순수 · tests/sms-logic.test.mjs). 규칙의 본체는 서버 sms-rules.ts.
export const GU_LIST = ["믿음", "소망", "사랑", "섬김", "은혜", "화평", "기쁨", "청년", "새가족"];
export const POSITION_LIST = ["장로", "안수집사", "권사", "집사", "성도"];
export const bytesOf = (t) => { let n = 0; for (const c of String(t)) n += c.codePointAt(0) > 0x7f ? 2 : 1; return n; };
export function lengthText(body) {
  const n = bytesOf(body);
  if (n > 2000) return `${n}/2000바이트 — 너무 길어요`;
  return n <= 90 ? `단문(SMS) ${n}/90바이트` : `장문(LMS) ${n}/2000바이트`;
}
export const countText = (c) => `보낼 분 ${c.send}명 · 번호 없음 ${c.noPhone}명 · 받지 않음 ${c.optout}명`;
export const confirmText = (c, won) => `${c.send}명에게 문자를 보냅니다. 예상 요금 ${won.toLocaleString("ko-KR")}원(부가세 포함 어림). 보낸 문자는 되돌릴 수 없어요.`;
export const ERRORS = {
  closed: "문자 보내기가 아직 닫혀 있어요",
  "test-only": "지금은 「나에게 먼저」만 열려 있어요",
  "need-test": "글이나 명단을 바꿨어요 — 「나에게 먼저」를 다시 해 주세요",
  changed: "받는 분 수가 달라졌어요 — 다시 확인해 주세요",
  empty: "보낼 분이 없어요",
  "over-batch": "한 번에 보낼 수 있는 수를 넘었어요",
  "over-day": "오늘 보낼 수 있는 수를 넘었어요",
  night: "밤 9시~아침 8시예요 — 한 번 더 확인해 주세요",
  duplicate: "이미 보낸 요청이에요 — 보낸 기록을 확인해 주세요",
  "wrong-region": "서버 지역이 달라 보내지 않았어요 — 새로고침 뒤 다시 해 주세요",
  "no-key": "문자 업체 키가 아직 없어요",
  overseas: "문자 업체가 해외 서버로 판정해 거절했어요",
  vendor: "문자 업체가 거절했어요",
  unknown: "갔는지 확인하지 못했어요 — 업체 화면에서 확인하기 전에는 다시 보내지 마세요",
  "bad-body": "글이 비었거나 너무 길어요",
  "bad-phone": "휴대폰 번호를 확인해 주세요",
  "bad-key": "화면을 새로고침해 주세요",
};
export function resultText(r) {
  const tail = r.stopped === "unknown" ? ` · ${r.unsent}명은 갔는지 모릅니다(다시 보내지 말고 업체 화면에서 확인)` : r.unsent ? ` · ${r.unsent}명은 보내지 않았어요` : "";
  return `보냄 ${r.sent}명 · 실패 ${r.failed}명${tail}`;
}
export const STATUS = { sending: "보내는 중", done: "보냄", failed: "실패", unknown: "확인 필요" };
