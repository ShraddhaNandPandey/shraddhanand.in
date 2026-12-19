import { redirect } from "next/navigation";

/**
 * Blog has been replaced by Daily Learning (/learning).
 * Redirects cleanly so any legacy link lands directly on the learning log.
 */
export default function BlogRedirectPage() {
  redirect("/learning");
}
