"use client";

import type { ReactNode } from "react";
import { LoadWhenIdle } from "@/components/load-when-idle";
import { VOICE_EVENT, VoiceAvailable } from "./voice-events";

const loadVoiceSheet = () => import("./voice-sheet").then((m) => m.VoiceSheet);

/** Says whether voice can be used here, and keeps its sheet ready on every page when it can. */
export function VoiceRoot({
  available,
  currency,
  locale,
  children,
}: {
  available: boolean;
  currency: string;
  locale: string;
  children: ReactNode;
}) {
  return (
    <VoiceAvailable value={available}>
      {children}
      {available ? (
        <LoadWhenIdle load={loadVoiceSheet} event={VOICE_EVENT} props={{ currency, locale }} />
      ) : null}
    </VoiceAvailable>
  );
}
