"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Global Error Caught:", error);
  }, [error]);

  return (
    <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center gap-6 bg-canvas px-4 text-center">
      <div className="rounded-xl border border-red-200 bg-red-50 p-4">
        <AlertCircle className="h-10 w-10 text-red-600" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Something went wrong
        </h1>
        <p className="text-slate-600">
          An unexpected error occurred. Please retry or return to the workspace.
        </p>
      </div>
      <div className="flex items-center gap-4">
        <button
          onClick={() => reset()}
          className="btn-primary"
        >
          Try again
        </button>
        <Link
          href="/"
          className="btn-secondary"
        >
          Return Home
        </Link>
      </div>
    </main>
  );
}
