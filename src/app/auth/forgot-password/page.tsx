import Link from "next/link";
import { Mail } from "lucide-react";
import { AuthBackground } from "@/components/ui/AuthBackground";
import { ForgotPasswordForm } from "@/components/ui/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <AuthBackground>
      <div className="onboarding-card max-w-lg text-center">
        <div className="onboarding-icon mx-auto size-12">
          <Mail className="size-6" />
        </div>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Forgot password</h1>
        <p className="mt-3 text-sm leading-6 onboarding-muted">
          Enter your email and RKISPro will send a Supabase Auth password reset link if the account exists.
        </p>
        <ForgotPasswordForm />
        <Link className="btn-secondary mt-6" href="/auth?mode=login">
          Back to login
        </Link>
      </div>
    </AuthBackground>
  );
}
