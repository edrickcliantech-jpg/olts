"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/services/api";
import { LOGIN_FORM_ID } from "@/constants";

export function LoginForm() {
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ username?: string; password?: string }>(
    {}
  );
  const [apiError, setApiError] = useState("");
  const [remember, setRemember] = useState(true);

  function validate(): boolean {
    const newErrors: { username?: string; password?: string } = {};
    if (!username) {
      newErrors.username = "Username is required";
    }
    if (!password) {
      newErrors.password = "Password is required";
    } else if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setApiError("");
    if (!validate()) return;

    setLoading(true);
    try {
      await login(username, password, remember);
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(err.message);
      } else {
        setApiError("Connection failed. Is the server running?");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.form
      id={LOGIN_FORM_ID}
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-3">
        <div className="space-y-2">
          <label
            htmlFor="username"
            className="text-sm font-medium text-[var(--foreground)]"
          >
            Username
          </label>
          <input
            id="username"
            name="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your username"
            autoComplete="username"
            aria-required="true"
            className={`flex h-10 w-full rounded-lg border bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 transition-colors duration-200 glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${errors.username ? "border-red-500 focus-visible:ring-red-500" : "border-[var(--border)]"}`}
            aria-invalid={!!errors.username}
            aria-describedby={errors.username ? "username-error" : undefined}
          />
          {errors.username && (
            <p id="username-error" className="text-sm text-red-500" role="alert">
              {errors.username}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password"
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Password
            </label>
            <button
              type="button"
              className="text-xs text-[var(--primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              aria-required="true"
              className={`flex h-10 w-full rounded-lg border bg-[var(--card)] px-3 py-2 pr-10 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 transition-colors duration-200 glass dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${errors.password ? "border-red-500 focus-visible:ring-red-500" : "border-[var(--border)]"}`}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && (
            <p id="password-error" className="text-sm text-red-500" role="alert">
              {errors.password}
            </p>
          )}
        </div>
      </div>

      <label className="flex items-center gap-2 cursor-pointer group">
        <input
          type="checkbox"
          name="remember"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          className="h-4 w-4 rounded border-[var(--border)] bg-[var(--card)] text-[var(--primary)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 transition-colors cursor-pointer"
        />
        <span className="text-sm text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
          Remember me
        </span>
      </label>

      {apiError && (
        <p className="text-sm text-red-500 text-center" role="alert">
          {apiError}
        </p>
      )}

      <Button type="submit" className="w-full" size="lg" loading={loading}>
        {loading ? "Signing in..." : "Sign in"}
      </Button>
    </motion.form>
  );
}
