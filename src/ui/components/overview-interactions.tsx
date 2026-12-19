"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@ui/components/ui/tabs";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@ui/components/ui/collapsible";
import { Button } from "@ui/components/ui/button";
import { ChevronDown } from "lucide-react";
import { Value } from "@ui/components/common";
import type { ChartRow } from "@ui/components/overview-charts";

const OverviewCharts = dynamic(()=>import("@ui/components/overview-charts").then(m=>m.OverviewCharts), {ssr:false,loading:()=> <p className="text-sm text-muted-foreground">Loading charts…</p>});

export function AttentionTabs({groups}:{groups:{name:string;count:number;amount:string|null;table:React.ReactNode}[]}) {
  return <Tabs defaultValue="All" className="gap-0">
    <div className="overflow-x-auto px-4"><TabsList variant="line" className="h-auto min-w-max justify-start">
      {groups.map(g=><TabsTrigger key={g.name} value={g.name} className="h-auto flex-col items-start gap-0.5 px-3 py-2">
        <span>{g.name}</span><span className="text-xs font-normal text-muted-foreground">{g.count} customers · <Value value={g.amount}/></span>
      </TabsTrigger>)}
    </TabsList></div>
    {groups.map(g=><TabsContent key={g.name} value={g.name} className="mt-2 border-t">{g.table}</TabsContent>)}
  </Tabs>;
}

export function ChartDisclosure({rows,currency}:{rows:ChartRow[];currency?:string}) {
  return <Collapsible className="rounded-lg border">
    <CollapsibleTrigger asChild><Button variant="ghost" className="group w-full justify-between px-4 text-base">
      Charts <ChevronDown className="transition-transform duration-200 ease-out group-data-[state=open]:rotate-180"/>
    </Button></CollapsibleTrigger>
    <CollapsibleContent className="border-t p-4"><OverviewCharts rows={rows} currency={currency}/></CollapsibleContent>
  </Collapsible>;
}

export function AnimatedPercent({value}:{value:number|null}) {
  const [shown,setShown] = useState(value);
  useEffect(()=>{
    if (value==null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame=0;
    let start:number|undefined;
    const tick=(time:number)=>{
      start ??= time;
      const progress=Math.min(1,(time-start)/220);
      setShown(value*(1-Math.pow(1-progress,3)));
      if(progress<1) frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[value]);
  return shown==null?<Value value={null}/>:<span className="inline-block min-w-[4ch] text-right">{new Intl.NumberFormat("en-US",{style:"percent",maximumFractionDigits:1}).format(shown)}</span>;
}
