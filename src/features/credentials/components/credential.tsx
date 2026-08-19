"use client";

import { CredentialType } from "@/generated/prisma";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  useCreateCredential,
  useUpdateCredential,
  useSuspenseCredential,
} from "../hooks/use-credentials";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import z from "zod";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { validateApiKey } from "@/lib/secrets";

const credentialFormSchema = (requireKey: boolean) =>
  z
    .object({
      name: z.string().trim().min(1, "Name is required"),
      type: z.enum(CredentialType),
      value: z.string(),
    })
    .superRefine((values, ctx) => {
      const trimmed = values.value.trim();
      if (!trimmed) {
        if (requireKey) {
          ctx.addIssue({
            code: "custom",
            path: ["value"],
            message: "API key is required",
          });
        }
        return;
      }

      const error = validateApiKey(values.type, trimmed);
      if (error) {
        ctx.addIssue({
          code: "custom",
          path: ["value"],
          message: error,
        });
      }
    });

type FormValues = z.infer<ReturnType<typeof credentialFormSchema>>;

const credentialTypeOptions = [
  {
    value: CredentialType.OPENAI,
    label: "OpenAI",
    logo: "/logos/openai.svg",
    placeholder: "sk-...",
  },
  {
    value: CredentialType.ANTHROPIC,
    label: "Anthropic",
    logo: "/logos/anthropic.svg",
    placeholder: "sk-ant-...",
  },
  {
    value: CredentialType.GEMINI,
    label: "Gemini",
    logo: "/logos/gemini.svg",
    placeholder: "AIza...",
  },
];

interface CredentialFormProps {
  initialData?: {
    id?: string;
    name: string;
    type: CredentialType;
    maskedValue?: string;
  };
}

export const CredentialForm = ({ initialData }: CredentialFormProps) => {
  const router = useRouter();
  const createCredential = useCreateCredential();
  const updateCredential = useUpdateCredential();
  const isEdit = Boolean(initialData?.id);

  const form = useForm<FormValues>({
    resolver: zodResolver(credentialFormSchema(!isEdit)),
    mode: "onChange",
    defaultValues: {
      name: initialData?.name || "",
      type: initialData?.type || CredentialType.OPENAI,
      value: "",
    },
  });

  const selectedType = form.watch("type");
  const placeholder =
    credentialTypeOptions.find((option) => option.value === selectedType)
      ?.placeholder ?? "sk-...";

  useEffect(() => {
    void form.trigger("value");
  }, [form, selectedType]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && initialData?.id) {
      await updateCredential.mutateAsync({
        id: initialData.id,
        name: values.name,
        type: values.type,
        ...(values.value ? { value: values.value } : {}),
      });
      return;
    }

    await createCredential.mutateAsync(values, {
      onSuccess: (data) => {
        router.push(`/credentials/${data.id}`);
      },
    });
  };

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>{isEdit ? "Edit Credential" : "Create Credential"}</CardTitle>
        <CardDescription>
          {isEdit
            ? "The stored key is encrypted. Leave the key field blank to keep the current secret."
            : "API keys are encrypted at rest and only shown to you in masked form."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="My API key" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {credentialTypeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            <Image
                              src={option.logo}
                              alt={option.label}
                              width={16}
                              height={16}
                            />
                            {option.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>API Key</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="off"
                      placeholder={
                        isEdit
                          ? initialData?.maskedValue || "Leave blank to keep current key"
                          : placeholder
                      }
                      {...field}
                    />
                  </FormControl>
                  {isEdit ? (
                    <FormDescription>
                      Current key: {initialData?.maskedValue ?? "****"}
                    </FormDescription>
                  ) : (
                    <FormDescription>
                      Stored encrypted. You will only see a masked preview later
                      (for example AIza...****).
                    </FormDescription>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-4">
              <Button
                type="submit"
                disabled={
                  createCredential.isPending ||
                  updateCredential.isPending ||
                  !form.formState.isValid
                }
              >
                {isEdit ? "Update" : "Create"}
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/credentials" prefetch>
                  Cancel
                </Link>
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

export const CredentialView = ({
  credentialId,
}: {
  credentialId: string;
}) => {
  const { data: credential } = useSuspenseCredential(credentialId);

  return <CredentialForm initialData={credential} />;
};
