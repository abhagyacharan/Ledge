import { NotFoundView } from "@/components/shell/not-found-view";

/** Any page inside the app that does not exist, or that this account may not open (/admin). */
export default function NotFound() {
  return <NotFoundView className="min-h-[70svh]" />;
}
