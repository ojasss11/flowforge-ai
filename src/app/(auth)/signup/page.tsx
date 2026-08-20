import { RegisterForm } from "@/features/auth/components/register-form";
import { isGithubOAuthEnabled, isGoogleOAuthEnabled } from "@/lib/auth";
import { requireUnauth } from "@/lib/auth-utils";

const Page = async () => {
  await requireUnauth();

  return (
    <RegisterForm
      githubEnabled={isGithubOAuthEnabled}
      googleEnabled={isGoogleOAuthEnabled}
    />
  );
};

export default Page;
