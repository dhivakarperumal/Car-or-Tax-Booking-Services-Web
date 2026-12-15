import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  UserPlus,
  UserRound,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";
import AuthHero from "./AuthHero";

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (form.password !== form.confirmPassword) {
      return toast.error("Passwords do not match");
    }
    if (form.password.length < 8 || form.password.length > 72) {
      return toast.error("Password must be between 8 and 72 characters");
    }

    setSubmitting(true);
    try {
      await api.post("/auth/register", {
        username: form.username,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });
      toast.success("Registration successful! Please login.");
      navigate("/login");
    } catch (error) {
      toast.error(error.response?.data?.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col overflow-x-hidden bg-white font-sans text-heading selection:bg-primary selection:text-white lg:h-screen lg:flex-row lg:overflow-hidden">
      <AuthHero image="/images/dwelcome.png" variant="register" />

      <section className="relative flex flex-1 items-center justify-center bg-gradient-to-br from-[#F8FAF9] via-white to-emerald-50/40 px-4 py-12 sm:px-8 lg:min-h-screen lg:w-[42%] lg:overflow-y-auto lg:px-6 lg:py-6">
        <div className="pointer-events-none absolute -right-28 -top-32 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative w-full max-w-[460px] rounded-[28px] border border-section bg-white px-5 pb-6 pt-12 shadow-[0_24px_70px_rgba(7,18,16,0.12)] sm:px-8 sm:pb-7 sm:pt-14">
          <div className="absolute left-1/2 top-0 h-[88px] w-[88px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-[5px] border-white bg-dark shadow-[0_0_0_4px_rgba(26,167,40,0.9),0_10px_25px_rgba(16,41,37,0.22)]">
            <img src="/images/logo.png" alt="DriveNow" className="h-full w-full object-cover object-left" />
          </div>

          <header className="text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-heading sm:text-[30px]">
              Create Your Account
            </h2>
            <p className="mt-1 text-sm text-slate-600 sm:text-base">
              Your next journey starts here
            </p>
          </header>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="space-y-1">
              <label htmlFor="register-username" className="block text-xs font-semibold text-heading">
                Full name
              </label>
              <div className="relative">
                <UserRound className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-secondary" />
                <input
                  id="register-username"
                  name="username"
                  type="text"
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={form.username}
                  onChange={handleChange}
                  className="h-12 w-full rounded-2xl border border-section bg-white pl-12 pr-4 text-sm text-heading outline-none transition placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/10"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="register-email" className="block text-xs font-semibold text-heading">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-secondary" />
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email address"
                  value={form.email}
                  onChange={handleChange}
                  className="h-12 w-full rounded-2xl border border-section bg-white pl-12 pr-4 text-sm text-heading outline-none transition placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/10"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="register-phone" className="block text-xs font-semibold text-heading">
                Mobile number
              </label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-secondary" />
                <input
                  id="register-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Enter your mobile number"
                  value={form.phone}
                  onChange={handleChange}
                  className="h-12 w-full rounded-2xl border border-section bg-white pl-12 pr-4 text-sm text-heading outline-none transition placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/10"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <div className="min-w-0 space-y-1">
                <label htmlFor="register-password" className="block text-[11px] font-semibold text-heading sm:text-xs">
                  Password
                </label>
                <div className="relative">
                  <LockKeyhole className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-dark-secondary" />
                  <input
                    id="register-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Password"
                    value={form.password}
                    onChange={handleChange}
                    className="h-12 min-w-0 w-full rounded-2xl border border-section bg-white pl-8 pr-8 text-xs text-heading outline-none transition placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/10 sm:text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-primary"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
                  </button>
                </div>
              </div>

              <div className="min-w-0 space-y-1">
                <label htmlFor="register-confirm-password" className="block text-[11px] font-semibold text-heading sm:text-xs">
                  Confirm password
                </label>
                <div className="relative">
                  <LockKeyhole className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-dark-secondary" />
                  <input
                    id="register-confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Confirm password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    className="h-12 min-w-0 w-full rounded-2xl border border-section bg-white pl-8 pr-8 text-xs text-heading outline-none transition placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/10 sm:text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-primary"
                  >
                    {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary-light to-primary px-4 text-base font-bold text-white shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:from-primary hover:to-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              <UserPlus className="h-5 w-5" />
              {submitting ? "Creating Account..." : "Create Account"}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-heading">
            Already have an account?{" "}
            <Link to="/login" className="font-bold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default Register;
