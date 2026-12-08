import { SkeletonCard, SkeletonStatCard, SkeletonTableRow, Table, TableBody, TableHead, TableHeader } from '@/components/ui';

export function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <SkeletonCard />
        </div>
        <div className="lg:col-span-4">
          <SkeletonCard />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>

      <Table>
        <TableHeader>
          <tr>
            <TableHead>Document</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Deadline</TableHead>
            <TableHead>Progress</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          <SkeletonTableRow columns={4} />
          <SkeletonTableRow columns={4} />
          <SkeletonTableRow columns={4} />
        </TableBody>
      </Table>
    </div>
  );
}
