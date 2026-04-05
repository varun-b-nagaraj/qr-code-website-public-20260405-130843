import Link from "next/link";

export default function AIPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-semibold text-county-green">Feature Removed</h1>
        <p className="mt-3 text-county-text">
          AI generation and photo-identification workflows have been removed from this site.
          Use the section-based research library and PDFs instead.
        </p>
        <div className="mt-6">
          <Link href="/species" className="rounded-full bg-county-green px-5 py-2 font-semibold text-white">
            Open Research Library
          </Link>
        </div>
      </section>
    </main>
  );
}
