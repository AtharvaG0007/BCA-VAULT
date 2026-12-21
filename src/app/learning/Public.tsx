import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { Link } from "react-router";
import { useAuth } from "../components/auth/AuthContext";
import { syllabus2026_27 } from "../data/syllabus";
import "./study.css";
export function Navbar() {
  const { user } = useAuth();
  return (
    <header className="vault row">
      <Link className="brand" to="/">
        BCA Vault
      </Link>
      <Link to="/notes">Notes</Link>
      <Link to="/pyq">Papers</Link>
      <Link className="action" to={user ? "/dashboard" : "/auth/login"}>
        {user ? "Dashboard" : "Sign in"}
      </Link>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="vault row">
      <Link to="/terms-and-conditions">Terms</Link>
      <Link to="/privacy-policy">Privacy</Link>
      <a href="mailto:bcavault07@gmail.com">Support</a>
    </footer>
  );
}
export function HomePage() {
  const { user } = useAuth();
  return (
    <main className="vault">
      <section className="intro">
        <small>BHARATI VIDYAPEETH · BCA</small>
        <h1>What are you studying today?</h1>
        <p>
          Follow your syllabus from the first lecture to the last revision
          session. Notes and practice are free for registered students.
        </p>
        <Link className="action" to={user ? "/dashboard" : "/auth/signup"}>
          {user ? "Continue studying" : "Create a student account"}
        </Link>
      </section>
      <h2>Explore the course</h2>
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <Link key={n} className="entry" to={"/semester/" + n}>
          <strong>Semester {n} →</strong>
          <p>
            {syllabus2026_27.semesters[n as 1 | 2]?.subjects
              .map((s) => s.displayTitle || s.officialTitle)
              .join(" · ") ||
              "Check the syllabus workspace for verified updates"}
          </p>
        </Link>
      ))}
    </main>
  );
}
export function UpdatePassword() {
  const { loading, user } = useAuth();
  const [message, set] = useState("");
  if (loading) return <p role="status">Checking recovery link…</p>;
  return (
    <main className="vault">
      <h1>Update password</h1>
      {!user ? (
        <p>
          This recovery link is missing or expired.{" "}
          <Link to="/auth/login">Request another link</Link>
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const password = String(new FormData(form).get("password"));
            const { error } = await supabase.auth.updateUser({ password });
            set(error?.message || "Password updated.");
            form.reset();
          }}
        >
          <label>
            New password
            <input
              type="password"
              name="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
            />
          </label>
          <button>Update password</button>
          <p role="status">{message}</p>
          <Link to="/dashboard">Dashboard</Link>
        </form>
      )}
    </main>
  );
}
