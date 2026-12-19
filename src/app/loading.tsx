import { Skeleton } from "@ui/components/ui/skeleton";
export default function Loading() {
  return <div className="flex flex-col gap-6" aria-label="Loading dashboard" aria-busy="true"><Skeleton className="h-56 w-full"/><Skeleton className="h-16 w-full"/><Skeleton className="h-72 w-full"/></div>;
}
