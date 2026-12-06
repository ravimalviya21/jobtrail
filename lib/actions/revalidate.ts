import "server-only";
import { revalidatePath } from "next/cache";

/** Everything under /app shares the layout's lookups and badges; refresh it all. */
export function revalidateApp() {
  revalidatePath("/app", "layout");
}
