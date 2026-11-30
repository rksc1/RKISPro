import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center gap-6 bg-canvas px-4 text-center">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <FileQuestion className="h-12 w-12 text-teal-700" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Page Not Found
        </h1>
        <p className="max-w-md text-lg text-slate-600">
          We couldn&apos;t find the page you&apos;re looking for. It might have been removed, renamed, or didn&apos;t exist in the first place.
        </p>
      </div>
      <div className="pt-4">
        <Link
          href="/"
          className="btn-primary"
        >
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}
