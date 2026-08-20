import { LoginForm } from "@/features/auth/components/login-form";
import { isGithubOAuthEnabled, isGoogleOAuthEnabled } from "@/lib/auth";
import { requireUnauth } from "@/lib/auth-utils";

const Page = async () => {
  await requireUnauth();

  return (
    <LoginForm
      githubEnabled={isGithubOAuthEnabled}
      googleEnabled={isGoogleOAuthEnabled}
    />
  );
};

export default Page;
