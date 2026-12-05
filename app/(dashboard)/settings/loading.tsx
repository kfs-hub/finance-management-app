import { BlockSkeleton, PageHeaderSkeleton } from '@/components/ui/PageSkeleton';

export default function SettingsLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <BlockSkeleton height="h-48" />
    </div>
  );
}
