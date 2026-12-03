import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/Auth.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { must } from "../lib/db.js";
export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null), [name, setName] = useState(""), [msg, setMsg] = useState(""), [err, setErr] = useState(""), [confirm, setConfirm] = useState(null);
  const load = useCallback(async () => {
    try {
      const [profile, favorites, trips, reviews] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("favorites").select("id,destinations(slug,name)").eq("user_id", user.id),
        supabase.from("trips").select("*").eq("user_id", user.id).order("start_date"),
        supabase.from("reviews").select("id,rating,review_text,destinations(slug,name)").eq("user_id", user.id).order("created_at", { ascending: false }),
      ]).then((r) => r.map(must));
      setData({ profile, favorites, trips, reviews }); setName(profile?.full_name ?? "");
    } catch (e) { setErr("Could not load your dashboard. " + e.message); }
  }, [user.id]);
  useEffect(() => { load(); }, [load]);
  async function act(query, done) { setErr(""); setMsg(""); const { error } = await query; if (error) return setErr(error.message); setMsg(done); load(); }
  function saveName(e) { e.preventDefault(); if (!name.trim()) return setErr("Enter your full name."); act(supabase.from("profiles").update({ full_name: name.trim() }).eq("id", user.id), "Profile saved."); }
  if (!data) return <main className="wrap py-16"><p role={err ? "alert" : "status"}>{err || "Loading your dashboard"}</p></main>;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = data.trips.filter((t) => t.end_date >= today).length;
  const row = "flex flex-wrap items-center justify-between gap-3 border-t border-ink/20 py-3";
  return <main className="wrap py-10">
    <h2>Welcome, {data.profile?.full_name || user.email}</h2>
    <p>{data.favorites.length} saved destination(s), {data.trips.length} trip(s), {upcoming} upcoming</p>
    {err && <p role="alert" className="err">{err}</p>}{msg && <p role="status" className="note">{msg}</p>}
    <h2 className="mt-10">My trips</h2>
    {data.trips.length ? data.trips.map((t) => <div key={t.id} className={row}><div><b>{t.trip_name}</b><br />{t.start_date} to {t.end_date}, {t.travelers} traveller(s)</div>
      <div className="flex gap-2"><Link className="btn" to={`/planner?trip=${t.id}`}>Open</Link>
        <button className="btn" onClick={() => confirm === t.id ? act(supabase.from("trips").delete().eq("id", t.id), "Trip deleted.") : setConfirm(t.id)}>{confirm === t.id ? "Confirm delete" : "Delete"}</button></div></div>)
      : <p>No trips yet. <Link className="underline" to="/planner">Plan one</Link>.</p>}
    <h2 className="mt-10">Favorites</h2>
    {data.favorites.length ? data.favorites.map((f) => <div key={f.id} className={row}><Link className="underline" to={`/destinations/${f.destinations.slug}`}>{f.destinations.name}</Link><button className="btn" onClick={() => act(supabase.from("favorites").delete().eq("id", f.id), "Removed.")}>Remove</button></div>)
      : <p>Tap a heart on any destination to save it.</p>}
    <h2 className="mt-10">My reviews</h2>
    {data.reviews.length ? data.reviews.map((r) => <div key={r.id} className={row}><div><Link className="underline" to={`/destinations/${r.destinations.slug}`}>{r.destinations.name}</Link>, {r.rating}/5<br />{r.review_text}</div></div>) : <p>No reviews yet.</p>}
    <h2 className="mt-10">Profile</h2>
    <form onSubmit={saveName} className="grid max-w-md gap-3"><p>{user.email}</p><label>Full name<input value={name} maxLength="100" onChange={(e) => setName(e.target.value)} /></label><button className="btn">Save profile</button><Link className="underline" to="/reset-password">Change password</Link></form>
  </main>;
}
