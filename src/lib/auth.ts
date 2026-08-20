import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "@/lib/db";

const githubClientId = process.env.GITHUB_CLIENT_ID;
const githubClientSecret = process.env.GITHUB_CLIENT_SECRET;
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const isGithubOAuthEnabled = Boolean(
  githubClientId && githubClientSecret,
);
export const isGoogleOAuthEnabled = Boolean(
  googleClientId && googleClientSecret,
);

const socialProviders = {
  ...(isGithubOAuthEnabled
    ? {
        github: {
          clientId: githubClientId as string,
          clientSecret: githubClientSecret as string,
        },
      }
    : {}),
  ...(isGoogleOAuthEnabled
    ? {
        google: {
          clientId: googleClientId as string,
          clientSecret: googleClientSecret as string,
        },
      }
    : {}),
};

const baseURL =
  process.env.BETTER_AUTH_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL,
  trustedOrigins: [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    "https://flowforge-ai-plum.vercel.app",
    "https://*.vercel.app",
  ].filter(Boolean) as string[],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  ...(Object.keys(socialProviders).length > 0 ? { socialProviders } : {}),
});
