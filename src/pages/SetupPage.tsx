import { AlertTriangle, Database, ExternalLink, GraduationCap, KeyRound, Server } from "lucide-react";
import { appName, collegeName } from "@/lib/env";
import { Badge, Card, PageHeader, SectionHeader } from "@/components/ui/Card";

const envRows = [
  { key: "VITE_SUPABASE_URL", value: "https://<project-ref>.supabase.co" },
  { key: "VITE_SUPABASE_ANON_KEY", value: "sb_publishable_… (or legacy anon key)" },
];

const serverRows = [
  { key: "SUPABASE_URL", value: "Same project URL" },
  { key: "SUPABASE_ANON_KEY", value: "Public anon key" },
  { key: "SUPABASE_SERVICE_ROLE_KEY", value: "Service role key (server only)" },
  { key: "PRINCIPAL_SETUP_KEY", value: "Long random one-time bootstrap key" },
  { key: "APP_URL", value: "https://your-deployment.vercel.app" },
];

export function SetupPage() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <PageHeader
          eyebrow="Configuration required"
          title={`${appName} is not connected to Supabase yet`}
          description={`${collegeName} needs a Supabase project before staff can sign in. Add the environment variables below to .env.local (or Vercel project settings) and restart the dev server.`}
          actions={<Badge tone="amber" dot>Environment missing</Badge>}
        />

        <Card>
          <SectionHeader
            title="Browser environment"
            description="Vite exposes only variables prefixed with VITE_. These are safe to ship to the browser."
            action={<span className="flex items-center gap-1.5 text-xs text-slate-500"><GraduationCap className="h-4 w-4" /> Frontend</span>}
          />
          <div className="table-scroll px-5 pb-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Variable</th>
                  <th>Expected value</th>
                </tr>
              </thead>
              <tbody>
                {envRows.map((row) => (
                  <tr key={row.key}>
                    <td className="font-mono text-[11px] font-semibold text-slate-700">{row.key}</td>
                    <td className="text-xs text-slate-500">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <SectionHeader
            title="Server-only environment"
            description="The invitation and one-time Principal setup endpoints run on Vercel and must never expose the service-role key or setup key to the browser."
            action={<span className="flex items-center gap-1.5 text-xs text-slate-500"><Server className="h-4 w-4" /> API</span>}
          />
          <div className="table-scroll px-5 pb-4">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Variable</th>
                  <th>Expected value</th>
                </tr>
              </thead>
              <tbody>
                {serverRows.map((row) => (
                  <tr key={row.key}>
                    <td className="font-mono text-[11px] font-semibold text-slate-700">{row.key}</td>
                    <td className="text-xs text-slate-500">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Database className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-semibold text-slate-900">Apply the migrations</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Link the Supabase CLI to the project and push the versioned migrations in{" "}
              <code className="rounded bg-slate-100 px-1">supabase/migrations</code>. The seed migration
              creates the Asia/Kolkata bell schedule.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-[11px] leading-relaxed text-brand-100">
              <code>{`supabase link --project-ref <ref>
supabase db push`}</code>
            </pre>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <KeyRound className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-semibold text-slate-900">Create the first Principal</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Open the hidden one-time page and enter the server's{" "}
              <code className="rounded bg-slate-100 px-1">PRINCIPAL_SETUP_KEY</code>. The page
              permanently disables itself once a Principal exists.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-[11px] leading-relaxed text-brand-100">
              <code>{`https://your-deployment.vercel.app/setup-principal`}</code>
            </pre>
          </Card>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            The app intentionally renders this setup screen instead of failing at runtime. Once the
            variables are present, reload the page. Deployment instructions live in the project README.
          </p>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
          <ExternalLink className="h-3 w-3" />
          See README.md for the complete go-live checklist.
        </p>
      </div>
    </div>
  );
}
