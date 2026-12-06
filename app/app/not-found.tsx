import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Not found"
      description="This item doesn't exist, or it belongs to someone else."
      action={
        <Button asChild variant="outline">
          <Link href="/app">Back to dashboard</Link>
        </Button>
      }
    />
  );
}
