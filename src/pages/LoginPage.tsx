import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  CalendarCheck2,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useAuth, roleHome } from "@/context/AuthContext";
import { appName, collegeName } from "@/lib/env";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Badge, Card } from "@/components/ui/Card";

const schema = z.object({
  email: z.string().min(1, "Enter your email address").email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

type LoginValues = z.infer<typeof schema>;

export function LoginPage() {
  const { profile, signIn, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  if (!loading && profile) {
    return <Navigate to={roleHome(profile.role)} replace />;
  }

  const origin = typeof location.state === "object" && location.state && "from" in location.state
    ? String((location.state as { from?: string }).from ?? "")
    : "";
  const destination = origin && origin !== "/login" ? origin : null;

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const next = await signIn(values.email, values.password);
      navigate(destination ?? roleHome(next.role), { replace: true });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Sign in failed. Please try again.");
    }
  });

  return (
    <div className="grid min-h-screen bg-brand-950 lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 20%, rgb(34 163 127 / 0.55), transparent 42%), radial-gradient(circle at 90% 75%, rgb(121 216 185 / 0.28), transparent 45%)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
          aria-hidden
        />

        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-400 text-brand-950 shadow-lg shadow-brand-950/50">
            <GraduationCap className="h-6 w-6" />
          </span>
          <div>
            <p className="text-lg font-semibold tracking-tight">{appName}</p>
            <p className="text-xs text-brand-200/80">{collegeName}</p>
          </div>
        </div>

        <div className="relative max-w-xl">
          <Badge tone="brand" className="bg-white/10 text-brand-100 ring-white/15" dot>
            Attendance operations
          </Badge>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight xl:text-[3.1rem]">
            Every class accounted for. Every day, on time.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-brand-100/75 xl:text-base">
            A single register for faculty, a live branch view for HODs, and a
            college-wide picture for the Principal — with finalized attendance
            kept separate from pending registers.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-brand-100/80">
            <li className="flex items-center gap-3">
              <CalendarCheck2 className="h-4 w-4 text-brand-300" />
              Period-wise attendance with a configurable Asia/Kolkata bell schedule
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4 text-brand-300" />
              Branch-isolated data, role-safe RLS and an audited correction log
            </li>
            <li className="flex items-center gap-3">
              <Users className="h-4 w-4 text-brand-300" />
              Versioned enrollments so section changes never rewrite history
            </li>
          </ul>
        </div>

        <div className="relative grid max-w-lg grid-cols-3 gap-3">
          {[
            { label: "Finalized only", value: "Attendance %" },
            { label: "Period-wise", value: "Registers" },
            { label: "Audited", value: "Corrections" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[10px] uppercase tracking-wider text-brand-200/60">{item.label}</p>
              <p className="mt-1 text-sm font-semibold text-white">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center bg-slate-50 px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-700 text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold text-slate-900">{appName}</p>
              <p className="text-xs text-slate-500">{collegeName}</p>
            </div>
          </div>

          <Card className="p-6 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Staff access</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Welcome back</h2>
            <p className="mt-1 text-sm text-slate-500">
              Sign in with the staff account issued by your college.
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field label="Email address" htmlFor="email" error={errors.email?.message} required>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@college.edu"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
              </Field>

              <Field label="Password" htmlFor="password" error={errors.password?.message} required>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Your password"
                    className="pr-11"
                    aria-invalid={Boolean(errors.password)}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              {formError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700" role="alert">
                  {formError}
                </div>
              ) : null}

              <Button
                type="submit"
                className="w-full"
                size="lg"
                loading={isSubmitting}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Sign in
              </Button>
            </form>

            <div className="mt-5 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
              <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <p>
                Your role and branch are assigned by the college administrator and cannot be
                changed from this app. Contact your HOD or the Principal if your access is wrong.
              </p>
            </div>
          </Card>

          <p className="mt-5 text-center text-[11px] text-slate-400">
            {appName} · {collegeName} ·{" "}
            <Link to="/login" className="underline decoration-slate-300 underline-offset-2">
              Secure staff portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
