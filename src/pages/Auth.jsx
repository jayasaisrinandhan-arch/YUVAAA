import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/Auth.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { passwordError, strength, validEmail } from "../lib/validation.js";
const titles = { register: "Create account", login: "Log in", forgot: "Forgot password", reset: "Set a new password" };
export default function AuthPage({ mode }) {
  const { user, loading } = useAuth(), nav = useNavigate(), loc = useLocation();
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [show, setShow] = useState({}), [err, setErr] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setErr(""); setMsg(""); }, [mode]);
  const needsEmail = mode !== "reset", needsPass = mode !== "forgot", needsConfirm = mode === "register" || mode === "reset";
  if (user && (mode === "login" || mode === "register")) return <Navigate to={loc.state?.from ?? "/dashboard"} replace />;
  function check() {
    if (mode === "register" && !f.name.trim()) return "Enter your full name.";
    if (needsEmail && !validEmail(f.email.trim())) return "Enter a valid email address.";
    if (mode === "login" && !f.password) return "Enter your password.";
    return needsConfirm ? passwordError(f.password, f.confirm) : "";
  }
  async function submit(e) {
    e.preventDefault(); setMsg("");
    const problem = check(); setErr(problem); if (problem) return;
    setBusy(true);
    try {
      const email = f.email.trim(), origin = window.location.origin;
      let r;
      if (mode === "register") r = await supabase.auth.signUp({ email, password: f.password, options: { data: { full_name: f.name.trim() }, emailRedirectTo: `${origin}/dashboard` } });
      if (mode === "login") r = await supabase.auth.signInWithPassword({ email, password: f.password });
      if (mode === "forgot") r = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` });
      if (mode === "reset") r = await supabase.auth.updateUser({ password: f.password });
      if (r.error) throw r.error;
      if (mode === "register" && !r.data.session) setMsg("Check your email for a verification link. If you already have an account, log in instead.");
      if (mode === "forgot") setMsg("If that email has an account, a reset link is on its way.");
      if (mode === "reset") nav("/dashboard");
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  const field = (key, label, type, auto) => {
    const pw = type === "password";
    return <div><label>{label}<input name={key} type={pw && show[key] ? "text" : type} autoComplete={auto} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></label>
      {pw && <button type="button" className="cursor-pointer text-sm underline" onClick={() => setShow({ ...show, [key]: !show[key] })}>{show[key] ? "Hide" : "Show"} {label.toLowerCase()}</button>}</div>;
  };
  if (mode === "reset" && !loading && !user) return <main className="wrap max-w-md py-16"><h2>Link needed</h2><p>Open the reset link from your email. If it has expired, request a new one.</p><Link className="btn mt-4" to="/forgot-password">Request a link</Link></main>;
  return <main className="wrap max-w-md py-12"><h2>{titles[mode]}</h2>
    <form noValidate onSubmit={submit} className="grid gap-4">
      {mode === "register" && field("name", "Full name", "text", "name")}
      {needsEmail && field("email", "Email", "email", "email")}
      {needsPass && field("password", mode === "reset" ? "New password" : "Password", "password", mode === "login" ? "current-password" : "new-password")}
      {needsConfirm && <><p className="text-sm">Password strength: {["Very weak", "Weak", "Fair", "Good", "Strong"][strength(f.password)]}</p><meter min="0" max="4" value={strength(f.password)} className="w-full" />{field("confirm", "Confirm password", "password", "new-password")}</>}
      {err && <p role="alert" className="err">{err}</p>}{msg && <p role="status" className="note">{msg}</p>}
      <button className="btn" disabled={busy}>{busy ? "Please wait" : titles[mode]}</button>
    </form>
    <p className="mt-4 flex gap-4 underline">{mode !== "login" && <Link to="/login">Log in</Link>}{mode === "login" && <><Link to="/register">Create account</Link><Link to="/forgot-password">Forgot password?</Link></>}</p>
  </main>;
}
