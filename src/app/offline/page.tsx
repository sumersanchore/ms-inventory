import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflineFallbackPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-[6px] border border-[#E1E7EF] bg-white p-6 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[6px] bg-[#FFF5E5] text-[#A15C05]">
          <WifiOff className="h-5 w-5" />
        </div>
        <h1 className="text-[18px] font-semibold text-[#172B40]">You are currently offline</h1>
        <p className="mt-2 text-[13px] text-[#526579]">
          Reconnect to open your workspace and post inventory.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link
            href="/app/a05-overview"
            className="inline-flex h-10 items-center rounded-[6px] bg-[#0859B6] px-4 text-[13px] font-medium text-white hover:bg-[#064B9A]"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
