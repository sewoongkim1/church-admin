// 솔라피 호출 — npm import 없이(Node 시험이 그대로 읽는다). 번호·본문을 로그에 찍지 않는다.
const URL_ = "https://api.solapi.com/messages/v4/send-many/detail";

export async function solapiAuth(key: string, secret: string, date: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(date + salt)));
  const hex = [...sig].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${hex}`;
}

export async function sendMany(
  cfg: { key: string; secret: string; from: string; fetchFn?: typeof fetch },
  messages: { to: string; text: string }[],
) {
  const salt = crypto.randomUUID().replace(/-/g, "");
  const auth = await solapiAuth(cfg.key, cfg.secret, new Date().toISOString(), salt);
  const all = (ok: boolean, code: string) => messages.map((m) => ({ to: m.to, ok, code }));
  let res: Response, body: any;
  try {
    res = await (cfg.fetchFn ?? fetch)(URL_, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: messages.map((m) => ({ to: m.to, from: cfg.from, text: m.text })) }),
    });
    body = await res.json();
  } catch {
    return { ok: false, error: "unknown", results: all(false, "unknown") };   // 보내졌는지 모른다 — 다시 보내지 않는다
  }
  if (!res.ok) {
    const error = body?.errorCode === "OverseasAccessBlocked" ? "overseas" : "vendor";
    return { ok: false, error, results: all(false, String(body?.errorCode ?? res.status)) };
  }
  const bad = new Map<string, string>((body?.failedMessageList ?? []).map((f: any) => [String(f.to), String(f.statusCode ?? "failed")]));
  return { ok: true, results: messages.map((m) => ({ to: m.to, ok: !bad.has(m.to), code: bad.get(m.to) ?? "" })) };
}
