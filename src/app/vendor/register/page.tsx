import Link from "next/link";
import { AuthBackground } from "@/components/ui/AuthBackground";
import { VendorTypeSelector } from "@/components/ui/VendorTypeSelector";

export default function VendorRegisterPage() {
  return (
    <AuthBackground>
      <div className="onboarding-card max-w-3xl">
        <Link className="onboarding-link text-sm" href="/auth">
          Back to role selection
        </Link>
        <div className="mt-5">
          <h1 className="text-3xl font-bold tracking-tight">Register your workshop or trade</h1>
          <p className="onboarding-muted mt-2 text-sm leading-6">Create your account, confirm your email, then complete the workshop review. Prepare your contact details and identity documents. Each upload can be up to 20 MiB, with a 40 MiB submission limit.</p>
        </div>
        <div className="mt-6">
          <VendorTypeSelector />
        </div>
        <p className="onboarding-muted mt-5 text-sm">Already registered? <Link className="onboarding-link" href="/auth?mode=login">Login</Link></p>
      </div>
    </AuthBackground>
  );
}
