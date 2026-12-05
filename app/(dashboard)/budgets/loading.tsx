import {
  BlockSkeleton,
  PageHeaderSkeleton,
  SummaryCardsSkeleton,
} from '@/components/ui/PageSkeleton';

export default function BudgetsLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <SummaryCardsSkeleton count={3} />
      <BlockSkeleton height="h-24" />
      <BlockSkeleton height="h-64" />
    </div>
  );
}
