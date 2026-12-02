import type { Metadata } from "next";
import { InstallPage } from "@/modules/site/components/install-page";

export const metadata: Metadata = {
  title: { absolute: "Install Ledge on your phone" },
  description:
    "Put Ledge on your Android or iPhone home screen in about thirty seconds. No app store, same account, and it opens like an app.",
};

/** Public: src/proxy.ts lets /install through without a session. */
export default function Page() {
  return <InstallPage />;
}
