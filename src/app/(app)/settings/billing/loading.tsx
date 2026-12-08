import { SectionSkeleton } from "@/modules/account/components/section-skeleton";

export default function Loading() {
  return (
    <SectionSkeleton
      title="Plan and billing"
      groups={[
        { label: "Current plan", rows: 1, tall: true },
        { label: "This month", rows: 2 },
      ]}
    />
  );
}
