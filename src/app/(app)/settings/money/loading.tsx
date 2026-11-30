import { SectionSkeleton } from "@/modules/account/components/section-skeleton";

export default function Loading() {
  return (
    <SectionSkeleton
      title="Money"
      groups={[
        { label: "Count money by", rows: 1 },
        { label: "Payday", rows: 1, tall: true },
      ]}
    />
  );
}
