import { DynamicEditor } from "@/features/editor/components/editor-dynamic";
import { EditorError } from "@/features/editor/components/editor-error";
import { EditorHeader } from "@/features/editor/components/editor-header";
import { EditorRouteSkeleton } from "@/features/editor/components/editor-route-skeleton";
import { requireAuth } from "@/lib/auth-utils";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { TRPCClientError } from "@trpc/client";
import { TRPCError } from "@trpc/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

interface PageProps {
  params: Promise<{
    workflowId: string;
  }>;
}

const isNotFoundError = (error: unknown) => {
  if (error instanceof TRPCError) {
    return error.code === "NOT_FOUND";
  }

  if (error instanceof TRPCClientError) {
    return error.data?.code === "NOT_FOUND";
  }

  return false;
};

const Page = async ({ params }: PageProps) => {
  await requireAuth();

  const { workflowId } = await params;
  const queryClient = getQueryClient();

  try {
    await queryClient.ensureQueryData(
      trpc.workflows.getOne.queryOptions({ id: workflowId }),
    );
  } catch (error) {
    if (isNotFoundError(error)) {
      notFound();
    }

    throw error;
  }

  return (
    <HydrateClient>
      <ErrorBoundary fallback={<EditorError />}>
        <Suspense fallback={<EditorRouteSkeleton />}>
          <EditorHeader workflowId={workflowId} />
          <main className="flex-1">
            <DynamicEditor workflowId={workflowId} />
          </main>
        </Suspense>
      </ErrorBoundary>
    </HydrateClient>
  );
};

export default Page;
