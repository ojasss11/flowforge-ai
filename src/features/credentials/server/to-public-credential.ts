import { Credential, CredentialType } from "@/generated/prisma";
import { decrypt } from "@/lib/encryption";
import { maskSecret } from "@/lib/secrets";

export type PublicCredential = {
  id: string;
  name: string;
  type: CredentialType;
  maskedValue: string;
  createdAt: Date;
  updatedAt: Date;
};

export const toPublicCredential = (
  credential: Credential,
): PublicCredential => {
  let maskedValue = "****";

  try {
    maskedValue = maskSecret(decrypt(credential.value));
  } catch {
    maskedValue = "****";
  }

  return {
    id: credential.id,
    name: credential.name,
    type: credential.type,
    maskedValue,
    createdAt: credential.createdAt,
    updatedAt: credential.updatedAt,
  };
};
