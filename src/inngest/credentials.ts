import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import { NonRetriableError } from "inngest";

export const decryptCredentialOnDemand = async ({
  credentialId,
  userId,
  nodeLabel,
}: {
  credentialId: string;
  userId: string;
  nodeLabel: string;
}): Promise<string> => {
  const credential = await prisma.credential.findUnique({
    where: {
      id: credentialId,
      userId,
    },
    select: {
      value: true,
    },
  });

  if (!credential) {
    throw new NonRetriableError(`${nodeLabel}: Credential not found`);
  }

  try {
    return decrypt(credential.value);
  } catch {
    throw new NonRetriableError(
      `${nodeLabel}: Credential could not be decrypted`,
    );
  }
};
