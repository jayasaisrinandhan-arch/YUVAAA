import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { destinations } from "../data/places.js";
import { useAuth } from "../context/Auth.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { buildPlan, rupees, tripError } from "../lib/planner.js";
const states = [...new Map(destinations.map((d) => [d.state_slug, d.state_name]))];
const iso = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const prefs = ["Adventure", "Nature", "Historical", "Religious", "Beaches", "Family", "Wildlife", "Food", "Relaxation", "Culture"];
function initial(slug) {
  const d = destinations.find((x) => x.slug === slug);
  const state = d?.state_slug ?? "kerala";
  return { name: "My trip", state, places: d ? [d.name] : destinations.filter((x) => x.state_slug === state).map((x) => x.name), start: iso(30), end: iso(34), travelers: 2, budget: 40000, stay: 2000, food: 600, transport: 1500, tickets: 200, prefs: [] };
}
export default function Planner() {
  const [params] = useSearchParams(), editId = params.get("trip"), { user } = useAuth(), nav = useNavigate();
  const [t, setT] = useState(() => initial(params.get("place")));
  const [plan, setPlan] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [ready, setReady] = useState(!editId);
  useEffect(() => {
    if (!editId || !user) return;
    supabase.from("trips").select("*").eq("id", editId).maybeSingle().then(({ data, error }) => {
      if (error || !data) return setErr("That trip could not be loaded.");
      setT(data.plan.inputs); setPlan(buildPlan(data.plan.inputs)); setReady(true);
    });
  }, [editId, user?.id]);
  const change = (patch) => { setT({ ...t, ...patch }); setPlan(null); };
  const toggle = (key, v) => change({ [key]: t[key].includes(v) ? t[key].filter((x) => x !== v) : [...t[key], v] });
  const input = (key, label, type = "number") => <label>{label}<input name={key} type={type} min="0" value={t[key]} onChange={(e) => change({ [key]: type === "number" ? (e.target.value === "" ? "" : +e.target.value) : e.target.value })} /></label>;
  function generate(e) { e.preventDefault(); const p = tripError(t) || (t.name.trim() ? "" : "Name your trip."); setErr(p); setPlan(p ? null : buildPlan(t)); }
  async function save() {
    if (!user) return nav("/login", { state: { from: "/planner" } });
    setBusy(true); setErr("");
    const row = { trip_name: t.name.trim(), state_slug: t.state, start_date: t.start, end_date: t.end, travelers: t.travelers, total_budget: t.budget || 0, plan: { inputs: t, ...plan } };
    const { error } = editId ? await supabase.from("trips").update(row).eq("id", editId) : await supabase.from("trips").insert(row);
    setBusy(false); if (error) setErr("Could not save. " + error.message); else nav("/dashboard");
  }
  if (!ready) return <main className="wrap py-16"><p role="status">{err || (user ? "Loading trip" : "Log in to edit this trip.")}</p></main>;
  const checks = (key, options) => <div className="flex flex-wrap gap-3">{options.map((o) => <label key={o} className="flex items-center gap-2"><input type="checkbox" className="!w-auto" checked={t[key].includes(o)} onChange={() => toggle(key, o)} />{o}</label>)}</div>;
  return <main className="wrap py-10"><h2>{editId ? "Edit trip" : "Plan your journey"}</h2>
    <p className="mb-6">A rule-based planner, with no AI. Daily costs start as examples, so replace them with your own. Preferences are saved with the trip but do not yet change the itinerary.</p>
    <div className="grid gap-10 lg:grid-cols-2">
      <form noValidate onSubmit={generate} className="grid min-w-0 content-start gap-3 sm:grid-cols-2">
        {input("name", "Trip name", "text")}
        <label>State or UT<select value={t.state} onChange={(e) => change({ state: e.target.value, places: [] })}>{states.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select></label>
        <fieldset className="sm:col-span-2"><legend className="font-semibold">Places</legend>{checks("places", destinations.filter((d) => d.state_slug === t.state).map((d) => d.name))}</fieldset>
        {input("start", "Start date", "date")}{input("end", "End date", "date")}{input("travelers", "Travellers")}{input("budget", "Your budget (₹)")}
        {input("stay", "Stay per night, room of 2 (₹)")}{input("food", "Food per person per day (₹)")}{input("transport", "Local transport per day (₹)")}{input("tickets", "Tickets per person per day (₹)")}
        <fieldset className="sm:col-span-2"><legend className="font-semibold">Preferences</legend>{checks("prefs", prefs)}</fieldset>
        {err && <p role="alert" className="err sm:col-span-2">{err}</p>}
        <button className="btn sm:col-span-2">Build itinerary</button>
      </form>
      <div className="min-w-0" aria-live="polite">{plan ? <>
        <div className="bg-ink p-5 text-white">Estimated total<div className="font-display text-4xl">{rupees(plan.total)}</div>{plan.left >= 0 ? `${rupees(plan.left)} within budget` : `${rupees(-plan.left)} over budget`}</div>
        <p className="my-3">{Object.entries(plan.costs).map(([k, v]) => `${k} ${rupees(v)}`).join(" · ")}. Travel to and from the state is not included.</p>
        {plan.itinerary.map((d, i) => <div key={d.date} className="border-t border-ink/20 py-3"><h3>Day {i + 1}, {d.date}</h3><p><b>Morning:</b> {d.morning}</p><p><b>Afternoon:</b> {d.afternoon}</p><p><b>Evening:</b> {d.evening}</p></div>)}
        {plan.unplaced.length > 0 && <p className="note">Add days to fit in {plan.unplaced.join(", ")}.</p>}
        <button className="btn mt-4" onClick={save} disabled={busy}>{editId ? "Save changes" : "Save trip"}</button>
      </> : <p className="note">Your day by day plan will appear here.</p>}
      {!user && <p className="mt-3"><Link className="underline" to="/login">Log in</Link> to save trips.</p>}</div>
    </div>
  </main>;
}
