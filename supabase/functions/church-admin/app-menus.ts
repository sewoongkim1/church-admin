// 암송앱 메뉴 권한(2026-12-29) — 표는 성경암송 supabase/app_menu_access.sql 의 것.
//   총괄이 앱 계정을 이름으로 찾아 미리 넣는다(성도님은 신청하지 않는다). 카카오 계정은 그분이 처음 들어올 때 암송앱 api 가 잇는다.
// ⚠️ 응답에 user_id · kakao_key 를 싣지 않는다. 사람을 가리키는 값은 시험 참여자 화면처럼 identity_key.
const norm = (v: unknown) => String(v ?? "").normalize("NFC").trim();
const who = (x: any) => x.type === "교구" ? [x.gu, x.mok].filter(Boolean).join("-") : [x.bu, x.grade].filter(Boolean).join(" ");

export function makeAppMenus({ db, audit }: { db: any; audit: (ctx: any, a: string, t: string, d?: Record<string, unknown>) => Promise<void> }) {
  async function list() {
    const m = await db.from("app_menus").select("key,label,sort").order("sort");
    if (m.error) throw m.error;
    const a = await db.from("app_menu_access").select("id,menu_key,user_id,linked_at,requested_at").eq("status", "active").order("requested_at").limit(500);
    if (a.error) throw a.error;
    const rows = (a.data ?? []) as any[];
    const users = new Map<string, any>();
    const ids = [...new Set(rows.map((r) => r.user_id))];
    for (let i = 0; i < ids.length; i += 50) {
      const u = await db.from("users").select("id,name,gu,mok,bu,grade,type").in("id", ids.slice(i, i + 50));
      if (u.error) throw u.error;
      for (const x of (u.data ?? []) as any[]) users.set(x.id, x);
    }
    const out = (r: any) => {
      const x = users.get(r.user_id);
      return { id: r.id, at: r.requested_at, linkedAt: r.linked_at, name: x ? x.name : "(알 수 없음)", who: x ? who(x) : "" };
    };
    return { ok: true, menus: ((m.data ?? []) as any[]).map((x) => ({ key: x.key, label: x.label, rows: rows.filter((r) => r.menu_key === x.key).map(out) })) };
  }
  // 앱에 한 번이라도 로그인한 분만 나온다. 동명이인은 소속 · 마지막 접속으로 가른다.
  async function find(b: any) {
    const q = norm(b.name);
    if (!q) return { ok: false, error: "no-name" };
    if (q.length > 40) return { ok: false, error: "too-long" };
    const r = await db.from("users").select("identity_key,type,gu,mok,bu,grade,name,last_seen_at")
      .ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`).order("name").order("id").limit(31);
    if (r.error) throw r.error;
    const rows = (r.data ?? []) as any[];
    return { ok: true, more: rows.length > 30,
      users: rows.slice(0, 30).map((u) => ({ key: u.identity_key, name: u.name ?? "", who: who(u), last_seen_at: u.last_seen_at ?? null })) };
  }
  async function add(ctx: any, b: any) {
    const menu = norm(b.menu), key = norm(b.key);
    if (!menu || !key) return { ok: false, error: "bad-args" };
    const m = await db.from("app_menus").select("key").eq("key", menu).maybeSingle();
    if (m.error) throw m.error;
    const u = await db.from("users").select("id").eq("identity_key", key).maybeSingle();
    if (u.error) throw u.error;
    if (!m.data || !u.data) return { ok: false, error: "not-found" };
    const r = await db.from("app_menu_access")
      .insert({ menu_key: menu, user_id: u.data.id, status: "active", decided_at: new Date().toISOString(), decided_by: ctx.member?.id ?? null })
      .select("id");
    if (r.error) {
      if (r.error.code === "23505") return { ok: false, error: "already" };
      throw r.error;
    }
    await audit(ctx, "appmenu.add", String(r.data?.[0]?.id ?? ""), { menu });
    return { ok: true };
  }
  async function change(ctx: any, b: any, action: "unlink" | "remove") {
    const id = Number(b.id);
    if (!Number.isInteger(id)) return { ok: false, error: "bad-args" };
    const t = db.from("app_menu_access");
    const r = await (action === "remove" ? t.delete() : t.update({ kakao_key: null, linked_at: null })).eq("id", id).select("menu_key");
    if (r.error) throw r.error;
    if (!r.data?.length) return { ok: false, error: "not-found" };
    await audit(ctx, "appmenu." + action, String(id), { menu: r.data[0].menu_key });
    return { ok: true };
  }
  return { list, find, add, unlink: (ctx: any, b: any) => change(ctx, b, "unlink"), remove: (ctx: any, b: any) => change(ctx, b, "remove") };
}
