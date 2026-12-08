import type { Metadata } from "next";
import { SectionHeader } from "@/modules/account/components/ui";
import { FeedbackForm } from "@/modules/feedback/components/feedback-form";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Send feedback" };

/** Settings › Send feedback: a message emailed to the owner. */
export default async function FeedbackPage() {
  const { user } = await requireUser();
  return (
    <>
      <SectionHeader title="Send feedback" />
      <FeedbackForm email={user.email} />
    </>
  );
}
