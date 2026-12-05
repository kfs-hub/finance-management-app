import {
  BlockSkeleton,
  PageHeaderSkeleton,
  SummaryCardsSkeleton,
} from '@/components/ui/PageSkeleton';

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <SummaryCardsSkeleton count={4} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BlockSkeleton />
        <BlockSkeleton />
      </div>
      <BlockSkeleton />
    </div>
  );
}
