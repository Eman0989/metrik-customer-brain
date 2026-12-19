import { Badge } from "@ui/components/ui/badge";
import { cn } from "@ui/lib/utils";

export function Value({value}:{value:string|null|undefined}) {
  return value == null ? <Badge variant="outline" className="text-muted-foreground"><span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-muted-foreground"/>Missing data</Badge> : <>{value}</>;
}

export function Pillar({pillar}:{pillar:string|null|undefined}) {
  const colors:Record<string,string> = {
    Grow:"text-emerald-400/80", Protect:"text-amber-400/80",
    Recover:"text-sky-400/80", "Data check":"text-violet-400/80"
  };
  return pillar ? <Badge variant="outline"><span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full bg-current", colors[pillar])}/>{pillar}</Badge> : <Value value={null}/>;
}
