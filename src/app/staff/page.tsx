import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Staff Console",
  robots: { index: false, follow: false },
};

export default function StaffPage() {
  return (
    <section className="mx-auto max-w-md rounded-md border bg-white p-6">
      <h1 className="text-lg font-semibold">Isolated Staff Console</h1>
      <p className="mt-3 text-sm">Staff access requires an isolated MFA service. Access is currently unavailable.</p>
    </section>
  );
}
