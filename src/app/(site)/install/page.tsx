import type { Metadata } from "next";
import { InstallPage } from "@/modules/site/components/install-page";
import { shareMeta } from "@/modules/site/share-meta";

const TITLE = "Install Ledge on your phone";
const DESCRIPTION =
  "Put Ledge on your Android or iPhone home screen in about thirty seconds. No app store, same account, and it opens like an app.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...shareMeta({ title: TITLE, description: DESCRIPTION, path: "/install" }),
};

/** Public: src/proxy.ts lets /install through without a session. */
export default function Page() {
  return <InstallPage />;
}
