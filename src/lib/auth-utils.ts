import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { ensureDbConnection } from "./db";

export const requireAuth = async () => {
  await ensureDbConnection();

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  return session;
};

/**
 * For server actions that cannot redirect. Realtime subscription tokens are
 * only ever issued for the caller's own channel.
 */
export const requireUserId = async () => {
  await ensureDbConnection();

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    throw new Error("Unauthorized");
  }

  return session.user.id;
};

export const requireUnauth = async () => {
  await ensureDbConnection();

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session) {
    redirect("/");
  }
};
