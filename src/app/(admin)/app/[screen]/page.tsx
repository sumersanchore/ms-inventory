import { readFileSync } from "node:fs";
import path from "node:path";
import { AppShell, Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusBanner } from "@/components/ui";

type ScreenRow = {
  phase: string;
  id: string;
  name: string;
  route: string;
  action: string;
  offline: string;
};

function loadScreens(): ScreenRow[] {
  const candidates = [
    path.resolve(process.cwd(), "dev-docs/shared/SCREEN-MAP.csv"),
    path.resolve(process.cwd(), "../../dev-docs/shared/SCREEN-MAP.csv"),
  ];
  const file = candidates.find((candidate) => {
    try { readFileSync(candidate, "utf8"); return true; } catch { return false; }
  });
  if (!file) return [];
  const [header, ...lines] = readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean);
  if (!header) return [];
  return lines.map((line) => {
    const [phase,id,name,route,action,offline] = line.match(/("([^"]|"")*"|[^,]+)/g)?.map((value) => value.replace(/^"|"$/g,"").replace(/""/g,'"')) ?? [];
    return { phase:phase ?? "", id:id ?? "", name:name ?? "", route:route ?? "", action:action ?? "", offline:offline ?? "" };
  }).filter((row) => row.route.startsWith("/app/"));
}

export default async function PhaseScreenPage({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params;
  const row = loadScreens().find((item) => item.route === `/app/${screen}`);
  if (!row) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <StatusBanner tone="error" title="Unknown screen" description={`No registered screen owns /app/${screen}.`} />
      </main>
    );
  }
  return (
    <AppShell brandTitle="MS Inventory" brandSubtitle={row.name} navItems={[]} headerRight={<Badge tone="primary">{row.id} · Phase {row.phase}</Badge>}>
      <div className="mx-auto max-w-5xl space-y-4">
        <StatusBanner
          tone="info"
          title={`${row.name} delivery gate`}
          description={`Offline mode: ${row.offline}. The ${row.action} action remains live only after the owning handler, migration and reconciliation checks are implemented.`}
        />
        <Card>
          <CardHeader><CardTitle>{row.name}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#4B6178]">Screen ID <span className="font-medium text-[#172B40]">{row.id}</span></p>
            <Button variant="secondary" disabled>{row.action}</Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
