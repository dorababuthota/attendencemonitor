import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useAuth, roleHome } from "@/context/AuthContext";
import { appName, collegeName } from "@/lib/env";
import { friendlyError } from "@/lib/utils";
import { getPrincipalSetupStatus, createPrincipalAccount } from "@/services/principalSetup";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Badge, Card, ErrorState, PageLoader } from "@/components/ui/Card";

const schema = z
  .object({
    fullName: z.string().min(2, "Enter the Principal's full name"),
    email: z.string().min(1, "Enter an email address").email("Enter a valid email address"),
    password: z.string().min(8, "Use at least 8 characters"),
    confirmPassword: z.string().min(1, "Re-enter the password"),
    setupKey: z.string().optional(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type SetupValues = z.infer<typeof schema>;

export function PrincipalSetupPage() {
  const { profile, signIn } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex,nofollow";
    document.head.appendChild(robots);
    document.title = "Principal setup · Attend";
    return () => {
      robots.remove();
      document.title = previousTitle;
    };
  }, []);

  const status = useQuery({
    queryKey: ["principal-setup-status"],
    queryFn: getPrincipalSetupStatus,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetupValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      setupKey: "",
    },
  });

  if (!status.isLoading && profile) {
    return <Navigate to={roleHome(profile.role)} replace />;
  }

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createPrincipalAccount({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        setupKey: values.setupKey || undefined,
      });
      try {
        const next = await signIn(values.email, values.password);
        navigate(roleHome(next.role), { replace: true });
      } catch {
        setCreated(true);
      }
    } catch (error) {
      setFormError(error instanceof Error ? friendlyError(error) : "Setup failed. Please try again.");
    }
  });

  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center justify-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-700 text-white shadow-sm">
            <GraduationCap className="h-6 w-6" />
          </span>
          <div>
            <p className="text-base font-semibold text-slate-900">{appName}</p>
            <p className="text-xs text-slate-500">{collegeName}</p>
          </div>
        </div>

        <Card className="p-6 sm:p-7">
          {status.isLoading ? (
            <PageLoader label="Checking setup availability…" />
          ) : status.error ? (
            <div className="space-y-4">
              <Badge tone="rose" dot>
                Setup unavailable
              </Badge>
              <ErrorState
                message={friendlyError(status.error)}
                onRetry={() => void status.refetch()}
              />
              <p className="text-xs text-slate-500">
                The one-time setup endpoint must be deployed with the service-role key and a{" "}
                <code className="rounded bg-slate-100 px-1">PRINCIPAL_SETUP_KEY</code>{" "}
                configured on the server.
              </p>
            </div>
          ) : !status.data?.needsPrincipal ? (
            <div className="space-y-5 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-500">
                <ShieldX className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-slate-950">
                  Setup already completed
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">
                  A Principal account already exists for this college. This one-time page is
                  permanently disabled. Sign in with the existing account instead.
                </p>
              </div>
              <Link to="/login">
                <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>Go to sign in</Button>
              </Link>
            </div>
          ) : created ? (
            <div className="space-y-5 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-700">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-slate-950">
                  Principal account created
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">
                  The account is ready. Sign in with the email and password you just chose.
                </p>
              </div>
              <Link to="/login">
                <Button rightIcon={<ArrowRight className="h-4 w-4" />}>Sign in</Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                    One-time setup
                  </p>
                  <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
                    Create the Principal
                  </h1>
                </div>
                <Badge tone="brand" dot>
                  First run
                </Badge>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                This page works only until the first Principal is created. Once the account
                exists it is permanently disabled. Keep the URL private.
              </p>

              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <Field label="Full name" htmlFor="fullName" error={errors.fullName?.message} required>
                  <Input
                    id="fullName"
                    autoComplete="name"
                    placeholder="Dr. Meera Nair"
                    aria-invalid={Boolean(errors.fullName)}
                    {...register("fullName")}
                  />
                </Field>

                <Field label="Email address" htmlFor="email" error={errors.email?.message} required>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="principal@college.edu"
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                </Field>

                <Field label="Password" htmlFor="password" error={errors.password?.message} required>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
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

                <Field
                  label="Confirm password"
                  htmlFor="confirmPassword"
                  error={errors.confirmPassword?.message}
                  required
                >
                  <Input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter the password"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    {...register("confirmPassword")}
                  />
                </Field>

                {status.data.requiresSetupKey ? (
                  <Field
                    label="Setup key"
                    htmlFor="setupKey"
                    error={errors.setupKey?.message}
                    hint="Configured by the operator as PRINCIPAL_SETUP_KEY."
                    required
                  >
                    <Input
                      id="setupKey"
                      autoComplete="off"
                      placeholder="One-time setup key"
                      {...register("setupKey")}
                    />
                  </Field>
                ) : null}

                {formError ? (
                  <div
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
                    role="alert"
                  >
                    {formError}
                  </div>
                ) : null}

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  loading={isSubmitting}
                  rightIcon={<ShieldCheck className="h-4 w-4" />}
                >
                  Create Principal account
                </Button>
              </form>

              <div className="mt-5 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
                <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <p>
                  This request is handled on the server with the service-role key. Roles and
                  branches can never be changed from the browser.
                </p>
              </div>
            </>
          )}
        </Card>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
          <LockKeyhole className="h-3 w-3" />
          {appName} · one-time owner setup
        </p>
      </div>
    </div>
  );
}
