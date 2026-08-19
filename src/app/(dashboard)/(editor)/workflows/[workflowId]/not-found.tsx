import Link from "next/link";
import { Button } from "@/components/ui/button";

const WorkflowNotFound = () => {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-lg font-semibold">Workflow not found</h1>
      <p className="text-sm text-muted-foreground">
        This workflow does not exist or you do not have access to it.
      </p>
      <Button asChild>
        <Link href="/workflows">Back to workflows</Link>
      </Button>
    </div>
  );
};

export default WorkflowNotFound;
