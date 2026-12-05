import { BlockSkeleton, PageHeaderSkeleton } from '@/components/ui/PageSkeleton';

export default function InsightsLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <BlockSkeleton height="h-20" />
        <BlockSkeleton height="h-20" />
      </div>
      <BlockSkeleton height="h-72" />
    </div>
  );
}
