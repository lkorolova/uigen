import { Loader2 } from "lucide-react";
import type { ToolInvocation } from "ai";

const TOOL_LABELS: Record<string, { active: string; done: string }> = {
  str_replace_editor: { active: "Writing code…", done: "Code updated" },
  file_manager: { active: "Organizing files…", done: "Files updated" },
};

interface ToolInvocationBadgeProps {
  toolInvocation: ToolInvocation;
}

export function ToolInvocationBadge({ toolInvocation }: ToolInvocationBadgeProps) {
  const label = TOOL_LABELS[toolInvocation.toolName] ?? { active: "Working…", done: "Done" };
  const isDone = toolInvocation.state === "result";

  return (
    <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs border border-neutral-200">
      {isDone ? (
        <>
          <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
          <span className="text-neutral-700">{label.done}</span>
        </>
      ) : (
        <>
          <Loader2 className="w-3 h-3 animate-spin text-blue-600 flex-shrink-0" />
          <span className="text-neutral-700">{label.active}</span>
        </>
      )}
    </div>
  );
}
