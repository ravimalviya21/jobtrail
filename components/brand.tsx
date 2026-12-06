import Link from "next/link";
import { BriefcaseBusiness } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold", className)}>
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <BriefcaseBusiness className="size-4" aria-hidden />
      </span>
      <span>JobTrail</span>
    </Link>
  );
}
