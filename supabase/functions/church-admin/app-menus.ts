// 암송앱 메뉴 권한(2026-12-29) — 표는 성경암송 supabase/app_menu_access.sql 의 것.
// ⚠️ 응답에 user_id · kakao_key 를 싣지 않는다.
const COLS = "id,menu_key,user_id,status,requested_at";
export function makeAppMenus({ db, audit }: { db: any; audit: (ctx: any, a: string, t: string, d?: Record<string, unknown>) => Promise<void> }) {
  async function list() {
    const m = await db.from("app_menus").select("key,label,sort").order("sort");
    if (m.error) throw m.error;
    const a = await db.from("app_menu_access").select(COLS).order("requested_at").limit(500);
    if (a.error) throw a.error;
    const rows = (a.data ?? []) as any[];
    const who = new Map<string, any>();
    const ids = [...new Set(rows.map((r) => r.user_id))];
    for (let i = 0; i < ids.length; i += 50) {
      const u = await db.from("users").select("id,name,gu,mok,bu,grade,type").in("id", ids.slice(i, i + 50));
      if (u.error) throw u.error;
      for (const x of (u.data ?? []) as any[]) who.set(x.id, x);
    }
    const out = (r: any) => {
      const x = who.get(r.user_id);
      return {
        id: r.id, status: r.status, at: r.requested_at, name: x ? x.name : "(알 수 없음)",
        who: !x ? "" : x.type === "교구" ? [x.gu, x.mok].filter(Boolean).join("-") : [x.bu, x.grade].filter(Boolean).join(" "),
      };
    };
    return { ok: true, menus: ((m.data ?? []) as any[]).map((x) => ({ key: x.key, label: x.label, rows: rows.filter((r) => r.menu_key === x.key).map(out) })) };
  }
  async function decide(ctx: any, b: any) {
    const id = Number(b.id), decision = String(b.decision);
    if (!Number.isInteger(id) || !["active", "rejected"].includes(decision)) return { ok: false, error: "bad-args" };
    const r = await db.from("app_menu_access").update({ status: decision, decided_at: new Date().toISOString(), decided_by: ctx.member?.id ?? null }).eq("id", id).select("menu_key");
    if (r.error) throw r.error;
    if (!r.data?.length) return { ok: false, error: "not-found" };
    await audit(ctx, decision === "active" ? "appmenu.approve" : "appmenu.reject", String(id), { menu: r.data[0].menu_key });
    return { ok: true };
  }
  async function remove(ctx: any, b: any) {
    const id = Number(b.id);
    if (!Number.isInteger(id)) return { ok: false, error: "bad-args" };
    const r = await db.from("app_menu_access").delete().eq("id", id).select("menu_key");
    if (r.error) throw r.error;
    if (!r.data?.length) return { ok: false, error: "not-found" };
    await audit(ctx, "appmenu.remove", String(id), { menu: r.data[0].menu_key });
    return { ok: true };
  }
  return { list, decide, remove };
}
