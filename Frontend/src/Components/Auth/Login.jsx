import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  LogIn,
  Mail,
} from "lucide-react";
import { FaApple } from "react-icons/fa";
import { toast } from "react-hot-toast";
import api from "../../api";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import AuthHero from "./AuthHero";

function Login() {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ identifier: "", password: "" });

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const completeLogin = (user, token, message) => {
    login(user, token);
    toast.success(message);
    navigate(user.role === "admin" ? "/admin" : "/", { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    try {
      const response = await api.post("/auth/login", form);
      completeLogin(response.data.user, response.data.token, "Login successful!");
    } catch (error) {
      console.error("Login Error:", error);
      toast.error(error.response?.data?.message || "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      const response = await api.post("/auth/google-login", {
        credential: credentialResponse.credential,
      });
      completeLogin(response.data.user, response.data.token, "Google Login Successful!");
    } catch (error) {
      console.error("Google Login Error:", error);
      toast.error(error.response?.data?.message || error.message || "Google Login Failed");
    }
  };

  return (
    <main className="flex min-h-screen flex-col overflow-x-hidden bg-white font-sans text-heading selection:bg-primary selection:text-white lg:h-screen lg:flex-row lg:overflow-hidden">
      <AuthHero />

      <section className="relative flex flex-1 items-center justify-center bg-gradient-to-br from-green-light/60 via-white to-background px-4 py-10 sm:px-8 lg:min-h-screen lg:w-[36%] lg:px-4 lg:py-8">
        <div className="pointer-events-none absolute -right-28 -top-32 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative w-full max-w-[460px] rounded-[28px] border border-section bg-white px-5 pb-6 pt-12 shadow-[0_24px_70px_rgba(7,18,16,0.12)] sm:px-8 sm:pb-8 sm:pt-14">
          <div className="absolute left-1/2 top-0 h-[88px] w-[88px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-[5px] border-white bg-dark shadow-[0_0_0_4px_rgba(26,167,40,0.9),0_10px_25px_rgba(16,41,37,0.22)]">
            <img src="/images/logo.png" alt="DriveNow" className="h-full w-full object-cover object-left" />
          </div>

          <header className="text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-heading sm:text-[30px]">
              Welcome Back
            </h2>
            <p className="mt-1 text-sm text-slate-600 sm:text-base">
              Sign in to continue your journey
            </p>
          </header>

          <nav aria-label="Account" className="mt-5 flex rounded-full bg-section/70 p-1">
            <span
              aria-current="page"
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-3 py-3 text-sm font-bold text-white shadow-md shadow-primary/20"
            >
              <LogIn className="h-4 w-4" />
              Login
            </span>
            <Link
              to="/register"
              className="flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-3 text-sm font-semibold text-heading transition-colors hover:text-primary"
            >
              <span className="text-base leading-none">＋</span>
              Register
            </Link>
          </nav>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="relative block">
              <span className="sr-only">Email address, username, or mobile number</span>
              <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-secondary" />
              <input
                name="identifier"
                type="text"
                autoComplete="username"
                placeholder="Enter your email address"
                value={form.identifier}
                onChange={handleChange}
                className="h-[52px] w-full rounded-2xl border border-section bg-white pl-12 pr-4 text-sm text-heading outline-none transition placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/10"
                required
              />
            </label>

            <label className="relative block">
              <span className="sr-only">Password</span>
              <LockKeyhole className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-secondary" />
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                className="h-[52px] w-full rounded-2xl border border-section bg-white pl-12 pr-12 text-sm text-heading outline-none transition placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-primary"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </label>

            <div className="flex items-center justify-between gap-3 py-0.5">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-heading">
                <input type="checkbox" className="h-5 w-5 rounded accent-primary" />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => toast.error("Password reset is not available yet. Please contact support.")}
                className="text-xs font-bold text-primary hover:underline sm:text-sm"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary-light to-primary px-4 text-base font-bold text-white shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:from-primary hover:to-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-5 w-5" />
              {submitting ? "Signing In..." : "Login Now"}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-sm font-medium text-heading">
            <span className="h-px flex-1 bg-section" />
            Or continue with
            <span className="h-px flex-1 bg-section" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 items-center justify-center [&>div]:w-full [&>div]:max-w-full [&_iframe]:!w-full">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => toast.error("Google sign-in could not be completed.")}
                type="standard"
                theme="outline"
                size="large"
                shape="pill"
                text="continue_with"
                width={190}
                logo_alignment="center"
              />
            </div>
            <button
              type="button"
              onClick={() => toast.error("Apple sign-in is not configured yet.")}
              className="flex h-10 items-center justify-center gap-2 rounded-full border border-section bg-white px-3 text-sm font-semibold text-heading transition hover:border-slate-300 hover:bg-slate-50"
            >
              <FaApple className="h-5 w-5" aria-hidden="true" />
              Apple
            </button>
          </div>

          <p className="mt-5 text-center text-xs text-heading sm:text-sm">
            Don&apos;t have an account?{" "}
            <Link to="/register" className="font-bold text-primary hover:underline">
              Create Account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default Login;
