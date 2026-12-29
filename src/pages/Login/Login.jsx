import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { TextField } from "../Admin/fields";
import { useThemeColor } from "../Admin/useThemeColor";
import "../Admin/material.css";
import "./Login.css";

const WRONG = "The email or password is wrong.";
const ERRORS = {
  "auth/invalid-credential": WRONG,
  "auth/user-not-found": WRONG,
  "auth/wrong-password": WRONG,
  "auth/invalid-email": WRONG,
  "auth/too-many-requests": "Too many failed attempts. Please try again later.",
};

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { login, enableDemoMode } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  useThemeColor();

  const signIn = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { isAdmin } = await login(email, password);
      if (isAdmin) {
        // Back to the page that asked for it.
        navigate(state?.from?.pathname || "/admin", { replace: true });
        return;
      }
      setError("This account can’t open the admin.");
    } catch (err) {
      console.error("Login error:", err);
      setError(ERRORS[err.code] ?? "Couldn’t sign in. Please check your connection and try again.");
    }
    setBusy(false);
  };

  return (
    <main className="md md-page md-center">
      <div className="md-card login">
        <h1>Sign in</h1>
        <form className="md-form" onSubmit={signIn}>
          <TextField
            id="email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            required
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            required
          />
          {error && <p className="md-message is-failed" role="alert">{error}</p>}
          <button type="submit" className="md-btn is-filled" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          {import.meta.env.DEV && (
            <button
              type="button"
              className="md-btn"
              onClick={() => {
                enableDemoMode();
                navigate("/admin");
              }}
            >
              Preview without signing in
            </button>
          )}
        </form>
        <Link to="/" className="md-btn">Back to the site</Link>
      </div>
    </main>
  );
};

export default Login;
