import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <main className="onboarding flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <div className="onboarding-icon size-14">
        <FileQuestion className="size-7" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Page Not Found
        </h1>
        <p className="onboarding-muted max-w-md text-base">
          We couldn&apos;t find the page you&apos;re looking for. It might have been removed, renamed, or didn&apos;t exist in the first place.
        </p>
      </div>
      <div className="pt-4">
        <Link
          href="/"
          className="btn-primary"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
