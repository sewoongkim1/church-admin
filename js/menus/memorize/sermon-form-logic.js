// ⛪ 설교·찬양 — 설교 구절 칸 검사 · 「고치기」 저장 꼴(순수 · 시험 tests/sermon-form-logic.test.mjs).
//   2026-12-27 — ② 「설교 구절」 칸에 유튜브 주소가 들어가 성도님 앱 「성경말씀」 자리에 주소가 그대로 보였다
//   (값이 있으면 AI 가 뽑은 구절 대신 그대로 쓴다).

export const URL_IN_SCRIPTURE = "설교 구절 칸에 인터넷 주소가 들어 있어요. 「누가복음 2:25-35」처럼 구절을 넣거나 비워 주세요.";

export const looksLikeUrl = (s) => /https?:|www\.|youtu\.?be/i.test(String(s ?? ""));

// ⚠️ 예배일의 이름은 `date` 다 — 성경암송 api 의 sermonStaffList 가 주고 sermonStaffSave 가 읽는 이름.
//   표의 칸 이름(svc_date)으로 보내면 서버가 빈 날짜로 알고 예배일을 지운다.
export const sermonDateOf = (s) => String((s && s.date) || "");

export const metaPayload = (id, f) => ({ id, title: f.title, date: f.date, category: f.category,
  preacher: f.preacher, hidden: !!f.hidden, scripture: f.scripture });
