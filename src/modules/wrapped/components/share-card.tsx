"use client";

import { Download, Share2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DashButton } from "@/components/dash/dash-button";
import { Switch } from "@/modules/account/components/ui";
import { shareRows } from "../cards";
import { canvasToBlob, drawShareCard } from "../share-image";
import type { YearInReview } from "../types";

const subscribeNever = () => () => undefined;

/** Only offer Share where the browser can send a picture file. */
function browserCanShare(): boolean {
  try {
    const probe = new File([""], "probe.png", { type: "image/png" });
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/**
 * The last card: a picture of the year drawn on a canvas, to save or share. Amounts stay out of
 * it until the switch is on, so the default picture is safe to post.
 */
export function ShareCard({
  review,
  money,
}: {
  review: YearInReview;
  money: (minor: number) => string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [showAmounts, setShowAmounts] = useState(false);
  const canShare = useSyncExternalStore(subscribeNever, browserCanShare, () => false);
  const [note, setNote] = useState("");
  const labelId = useId();
  const rows = useMemo(() => shareRows(review, showAmounts, money), [review, showAmounts, money]);

  useEffect(() => {
    if (canvas.current) void drawShareCard(canvas.current, { year: review.year, rows });
  }, [review.year, rows]);

  const fileName = `ledge-${review.year}.png`;

  async function save() {
    if (!canvas.current) return;
    const blob = await canvasToBlob(canvas.current);
    if (!blob) return setNote("Could not make the picture. Try again.");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote("Saved.");
  }

  async function share() {
    if (!canvas.current) return;
    const blob = await canvasToBlob(canvas.current);
    if (!blob) return setNote("Could not make the picture. Try again.");
    try {
      await navigator.share({
        files: [new File([blob], fileName, { type: "image/png" })],
        title: `My ${review.year} in Ledge`,
      });
    } catch (error) {
      // Closing the share sheet is not an error.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setNote("Sharing did not work here. Use Save image instead.");
      }
    }
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <h2 className="sr-only">Share your year</h2>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Your ${review.year} in review: ${rows.map((r) => `${r.label} ${r.value}`).join(", ")}`}
          className="max-h-full max-w-full rounded-2xl border border-dash-edge object-contain"
          style={{ aspectRatio: "1080 / 1350" }}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span id={labelId} className="text-[14px] font-medium text-dash-ink">
          Show amounts
        </span>
        <Switch on={showAmounts} onChange={setShowAmounts} labelledBy={labelId} />
      </div>
      <div className="flex gap-2">
        <DashButton onClick={save} className="flex-1">
          <Download aria-hidden /> Save image
        </DashButton>
        {canShare ? (
          <DashButton variant="secondary" onClick={share} className="flex-1">
            <Share2 aria-hidden /> Share
          </DashButton>
        ) : null}
      </div>
      <p role="status" className="min-h-4 text-center text-[13px] text-dash-ink-soft">
        {note}
      </p>
    </div>
  );
}
