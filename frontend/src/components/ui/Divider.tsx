import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface DividerProps extends HTMLAttributes<HTMLDivElement> {
  label?: string;
}

const Divider = forwardRef<HTMLDivElement, DividerProps>(
  ({ className, label, ...props }, ref) => {
    if (label) {
      return (
        <div
          ref={ref}
          className={cn("flex items-center gap-3", className)}
          {...props}
        >
          <div className="flex-1 h-px bg-[var(--border)]" />
          <span className="text-xs text-[var(--muted-foreground)]">{label}</span>
          <div className="flex-1 h-px bg-[var(--border)]" />
        </div>
      );
    }
    return (
      <div
        ref={ref}
        className={cn("h-px w-full bg-[var(--border)]", className)}
        {...props}
      />
    );
  }
);
Divider.displayName = "Divider";

export { Divider };
