import Link from "next/link";
import { WifiOff, ArrowRight } from "lucide-react";

export default function OfflineFallbackPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] px-5 py-12">
      <div className="w-full max-w-md rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center shadow-[var(--shadow-panel)]">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-[18px] border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]">
          <WifiOff className="h-7 w-7" strokeWidth={1.75} />
        </div>
        <h1 className="type-card-heading">You are currently offline</h1>
        <p className="mt-2.5 text-[15px] font-medium leading-relaxed text-[#64748B]">
          Reconnect to open your workspace and post inventory. Any pending work saved inside an
          enrolled device vault remains safely preserved.
        </p>
        <div className="mt-7 flex justify-center">
          <Link
            href="/app/a05-overview"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] bg-[#0057A8] px-6 text-[15px] font-semibold text-white shadow-[var(--shadow-btn-blue)] hover:bg-[#005097]"
          >
            Return to Home
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </Link>
        </div>
      </div>
    </main>
  );
}
