import { ListPageSkeleton } from "@/components/admin/Skeleton";

export default function ExpensesLoading() {
  return <ListPageSkeleton columns={6} rows={8} />;
}
