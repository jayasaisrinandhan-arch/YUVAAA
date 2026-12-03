import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/Auth.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { destinationRow, must } from "../lib/db.js";
export default function Reviews({ slug }) {
  const { user } = useAuth();
  const [id, setId] = useState(null), [list, setList] = useState(null), [rating, setRating] = useState(5), [text, setText] = useState(""), [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      const d = await destinationRow(slug); if (!d) throw new Error("This place is not in the database yet.");
      const rows = must(await supabase.from("reviews").select("*").eq("destination_id", d.id).order("created_at", { ascending: false }));
      setId(d.id); setList(rows);
      const mine = rows.find((r) => r.user_id === user?.id);
      setRating(mine?.rating ?? 5); setText(mine?.review_text ?? "");
    } catch (e) { setErr("Could not load reviews. " + e.message); }
  }, [slug, user?.id]);
  useEffect(() => { setList(null); setErr(""); load(); }, [load]);
  const mine = list?.find((r) => r.user_id === user?.id);
  async function run(query) { setErr(""); const { error } = await query; if (error) setErr(error.message); else load(); }
  function save(e) {
    e.preventDefault();
    if (text.trim().length < 3) return setErr("Write at least 3 characters.");
    const row = { rating: +rating, review_text: text.trim() };
    run(mine ? supabase.from("reviews").update(row).eq("id", mine.id) : supabase.from("reviews").insert({ ...row, destination_id: id }));
  }
  const avg = list?.length ? (list.reduce((a, r) => a + r.rating, 0) / list.length).toFixed(1) : null;
  return <section className="mt-10">
    <h2>Reviews</h2>
    {err && <p role="alert" className="err">{err}</p>}
    {!list ? !err && <p>Loading reviews</p> : <>
      <p>{avg ? `${avg} out of 5 from ${list.length} review(s)` : "Be the first to review this destination."}</p>
      {list.map((r) => <div key={r.id} className="border-t border-ink/20 py-3"><b>{r.author_name}</b>, {r.rating}/5<p>{r.review_text}</p></div>)}
      {user ? <form onSubmit={save} className="mt-4 grid max-w-xl gap-3">
        <label>Rating<select value={rating} onChange={(e) => setRating(e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Your review<textarea rows="3" maxLength="2000" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="flex gap-2"><button className="btn">{mine ? "Update review" : "Post review"}</button>
          {mine && <button type="button" className="btn" onClick={() => run(supabase.from("reviews").delete().eq("id", mine.id))}>Delete</button>}</div>
      </form> : <p><Link className="underline" to="/login">Log in</Link> to write a review.</p>}
    </>}
  </section>;
}
