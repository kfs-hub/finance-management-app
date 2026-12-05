import {
  BlockSkeleton,
  PageHeaderSkeleton,
  SummaryCardsSkeleton,
} from '@/components/ui/PageSkeleton';

export default function SavingsLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <SummaryCardsSkeleton count={4} />
      <BlockSkeleton height="h-24" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <BlockSkeleton height="h-44" />
        <BlockSkeleton height="h-44" />
      </div>
    </div>
  );
}
