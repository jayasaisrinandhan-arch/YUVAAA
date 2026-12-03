import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "./context/Auth.jsx";
import { supabase } from "./lib/supabaseClient.js";
import Home from "./pages/Home.jsx";
import Explore from "./pages/Explore.jsx";
import Destination from "./pages/Destination.jsx";
import Planner from "./pages/Planner.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import AuthPage from "./pages/Auth.jsx";
function Protected({ children }) {
  const { user, loading } = useAuth(), loc = useLocation();
  if (loading) return <p className="wrap py-16">Loading</p>;
  return user ? children : <Navigate to="/login" replace state={{ from: loc.pathname }} />;
}
export default function App() {
  const { user } = useAuth(), nav = useNavigate(), [err, setErr] = useState("");
  async function logout() { setErr(""); const { error } = await supabase.auth.signOut(); if (error) setErr(error.message); else nav("/"); }
  return <>
    <nav className="border-b border-ink/20"><div className="wrap flex flex-wrap items-center justify-between gap-3 py-4">
      <Link to="/" className="font-display text-2xl font-bold">YUVA TOURISM</Link>
      <div className="flex flex-wrap gap-4 font-semibold"><Link to="/explore">Explore</Link><Link to="/planner">Trip planner</Link>
        {user ? <><Link to="/dashboard">Dashboard</Link><button className="cursor-pointer font-semibold" onClick={logout}>Log out</button></> : <><Link to="/login">Log in</Link><Link to="/register">Sign up</Link></>}</div>
    </div>{err && <p role="alert" className="err wrap">{err}</p>}</nav>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/explore" element={<Explore />} />
      <Route path="/destinations/:slug" element={<Destination />} />
      <Route path="/planner" element={<Planner />} />
      <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
      <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/forgot-password" element={<AuthPage key="forgot" mode="forgot" />} />
      <Route path="/reset-password" element={<AuthPage key="reset" mode="reset" />} />
      <Route path="*" element={<main className="wrap py-16"><h2>Page not found</h2><Link className="btn" to="/">Go home</Link></main>} />
    </Routes>
    <footer className="mt-16 bg-ink py-8 text-white"><div className="wrap"><b>YUVA TOURISM</b><p>Discover India. Plan Your Journey. Create Memories.</p></div></footer>
  </>;
}
