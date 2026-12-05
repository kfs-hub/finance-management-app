import { BlockSkeleton, PageHeaderSkeleton } from '@/components/ui/PageSkeleton';

export default function ImportTransactionsLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <BlockSkeleton height="h-44" />
    </div>
  );
}
