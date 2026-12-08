import { Instrument_Serif } from "next/font/google";
import "@/modules/site/site.css";

// The site's one extra face: a serif italic for one word per headline (O's Claude Design canvas).
const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["italic"],
});

/** The public pages (/welcome and /install): no sign-in, light or dark with the app's theme, styles from site.css. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <div className={`${instrumentSerif.variable} flex flex-1 flex-col`}>{children}</div>;
}
