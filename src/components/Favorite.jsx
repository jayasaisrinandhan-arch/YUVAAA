import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/Auth.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { destinationRow, must } from "../lib/db.js";
export default function Favorite({ slug }) {
  const { user } = useAuth(), nav = useNavigate(), loc = useLocation();
  const [id, setId] = useState(null), [on, setOn] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => {
    let live = true; setOn(false); setId(null);
    if (user) (async () => {
      const d = await destinationRow(slug); if (!d || !live) return;
      const row = must(await supabase.from("favorites").select("id").eq("destination_id", d.id).eq("user_id", user.id).maybeSingle());
      if (live) { setId(d.id); setOn(!!row); }
    })().catch(() => live && setErr("Favorites are unavailable."));
    return () => { live = false; };
  }, [slug, user?.id]);
  async function toggle() {
    if (!user) return nav("/login", { state: { from: loc.pathname } });
    setBusy(true); setErr("");
    try {
      const did = id ?? (await destinationRow(slug))?.id;
      if (!did) throw new Error("This place is not in the database yet.");
      must(on ? await supabase.from("favorites").delete().eq("destination_id", did).eq("user_id", user.id)
              : await supabase.from("favorites").insert({ destination_id: did }));
      setOn(!on);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  return <>
    <button type="button" className="cursor-pointer border border-ink px-4 text-xl" onClick={toggle} disabled={busy} aria-pressed={on} aria-label={on ? "Remove from favorites" : "Add to favorites"}>{on ? "♥" : "♡"}</button>
    {err && <span role="alert" className="err text-sm">{err}</span>}
  </>;
}
