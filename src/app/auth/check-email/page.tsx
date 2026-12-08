import { AuthBackground } from "@/components/ui/AuthBackground";
import { EmailConfirmationNotice } from "@/components/ui/EmailConfirmationNotice";
import { enquiryReturn } from "@/lib/auth/enquiry-return";

export default async function CheckEmailPage({
  searchParams
}: {
  searchParams: Promise<{ email?: string; role?: string; next?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthBackground>
      <EmailConfirmationNotice email={params.email} role={params.role} enquiryNext={enquiryReturn(params.next)} />
    </AuthBackground>
  );
}
