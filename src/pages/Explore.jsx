import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient.js";
import { destinations as local } from "../data/places.js";
import DestinationCard from "../components/DestinationCard.jsx";
const SIZE = 12;
const regions = ["North", "South", "East", "West", "Central", "Northeast"];
const states = [...new Map(local.map((d) => [d.state_slug, d.state_name]))];
export default function Explore() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "", region = params.get("region") ?? "", state = params.get("state") ?? "", page = Math.max(1, +params.get("page") || 1);
  const [res, setRes] = useState(null);
  const set = (k, v) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); if (k !== "page") n.delete("page"); setParams(n, { replace: true }); };
  useEffect(() => {
    let live = true;
    const term = q.replace(/[%_,()\\]/g, " ").trim(), from = (page - 1) * SIZE;
    const timer = setTimeout(async () => {
      let query = supabase.from("destinations").select("slug,name,states!inner(slug,name,region)", { count: "exact" }).order("name");
      if (term) {
        const ids = states.filter(([, n]) => n.toLowerCase().includes(term.toLowerCase())).map(([s]) => s);
        const stateRows = ids.length ? (await supabase.from("states").select("id").in("slug", ids)).data ?? [] : [];
        query = query.or(`name.ilike.%${term}%` + (stateRows.length ? `,state_id.in.(${stateRows.map((r) => r.id).join(",")})` : ""));
      }
      if (region) query = query.eq("states.region", region);
      if (state) query = query.eq("states.slug", state);
      const { data, count, error } = await query.range(from, from + SIZE - 1);
      if (!live) return;
      if (!error && data) return setRes({ rows: data.map((d) => ({ slug: d.slug, name: d.name, state_name: d.states.name, region: d.states.region })), count });
      const all = local.filter((d) => (!region || d.region === region) && (!state || d.state_slug === state) && `${d.name} ${d.state_name}`.toLowerCase().includes(term.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
      setRes({ rows: all.slice(from, from + SIZE), count: all.length, offline: true });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [q, region, state, page]);
  const pages = Math.max(1, Math.ceil((res?.count ?? 0) / SIZE));
  return <main className="wrap py-10">
    <h2>Explore India</h2>
    <div className="mb-6 grid gap-3 md:grid-cols-3">
      <label>Search<input type="search" value={q} onChange={(e) => set("q", e.target.value)} placeholder="Place or state" /></label>
      <label>Region<select value={region} onChange={(e) => set("region", e.target.value)}><option value="">All regions</option>{regions.map((r) => <option key={r}>{r}</option>)}</select></label>
      <label>State or UT<select value={state} onChange={(e) => set("state", e.target.value)}><option value="">All</option>{states.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select></label>
    </div>
    {res?.offline && <p className="note mb-4">The database could not be reached, so this is the built-in list.</p>}
    {!res ? <p>Searching</p> : <>
      <p className="mb-4" aria-live="polite">{res.count} destination(s)</p>
      {res.rows.length ? <div className="grid-cards">{res.rows.map((d) => <DestinationCard key={d.slug} d={d} />)}</div> : <p>No match. Try a shorter word or clear a filter.</p>}
      <div className="mt-8 flex items-center gap-4"><button className="btn" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>Previous</button><span>Page {page} of {pages}</span><button className="btn" disabled={page >= pages} onClick={() => set("page", String(page + 1))}>Next</button></div>
    </>}
  </main>;
}
