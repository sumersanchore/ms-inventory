import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  title: "Super Admin Console",
  robots: { index: false, follow: false },
};

export default function StaffPage() {
  return (
    <section className="mx-auto my-8 max-w-lg rounded-[24px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center shadow-[var(--shadow-card)]">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-[18px] border border-[#FECACA] bg-[#FEF2F2] text-[#D32F2F]">
        <ShieldAlert className="h-7 w-7" strokeWidth={1.75} />
      </div>
      <h1 className="type-card-heading">Super Admin Console</h1>
      <p className="mt-2.5 text-[15px] font-medium leading-relaxed text-[#64748B]">
        Only platform Super Admin accounts are permitted here (separate from business owner accounts). Isolated MFA access is currently unavailable.
      </p>
    </section>
  );
}
