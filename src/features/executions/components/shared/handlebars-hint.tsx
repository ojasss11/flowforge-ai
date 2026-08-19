import { Badge } from "@/components/ui/badge";

export const HandlebarsHint = () => {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="secondary" className="font-mono text-[10px]">
        {"{{variable}}"}
      </Badge>
      <Badge variant="outline" className="font-mono text-[10px]">
        {"{{json variable}}"}
      </Badge>
    </div>
  );
};
