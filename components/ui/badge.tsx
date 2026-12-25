import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold",
  { variants: { variant: { default: "bg-primary text-primary-foreground", secondary: "bg-muted text-foreground", outline: "border border-border text-muted-foreground" } },
    defaultVariants: { variant: "default" } });
export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
