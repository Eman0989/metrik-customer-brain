"use client";
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, BarChart, Bar, Cell } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@ui/components/ui/chart";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@ui/components/ui/card";
import { formatMoney } from "@ui/lib/metrik/format";

export interface ChartRow { id:string; name:string; credits:number|null; rate:number|null; pillar:string|null; contribution:number|null }
const config = { rate:{label:"Success rate",color:"var(--chart-1)"}, contribution:{label:"Contribution",color:"var(--chart-1)"} };
export function OverviewCharts({rows,currency}:{rows:ChartRow[];currency?:string}) {
  const known=rows.filter(r=>r.credits!=null && r.rate!=null);
  const values=rows.filter(r=>r.contribution!=null).sort((a,b)=>(b.contribution??0)-(a.contribution??0));
  const money=(n:number)=>formatMoney(n,{currency,money_unit:"units"})??"Missing data";
  return <div className="grid gap-4 lg:grid-cols-2">
    <Card className="gap-3 py-4 shadow-none"><CardHeader className="px-4"><CardTitle className="text-base">Credit consumption and success</CardTitle><CardDescription>Each point represents one customer.</CardDescription></CardHeader>
      <CardContent className="px-4">{known.length?<ChartContainer config={config} className="aspect-auto h-72 w-full">
        <ScatterChart margin={{top:12,right:16,bottom:24,left:4}}>
          <CartesianGrid vertical={false}/>
          <XAxis type="number" dataKey="credits" name="Credits" tickFormatter={n=>Number(n).toLocaleString("en-US")} label={{value:"Credits consumed",position:"insideBottom",offset:-14}}/>
          <YAxis type="number" dataKey="rate" name="Success rate" domain={[0,100]} tickFormatter={n=>`${n}%`} width={48}/>
          <ChartTooltip cursor={{stroke:"var(--border)"}} content={<ChartTooltipContent/>}/>
          <Scatter data={known} fill="var(--chart-1)" animationDuration={200}>
            {known.map(r=><Cell key={r.id} fill={r.id==="C1"||r.id==="C2"?"var(--chart-1)":"var(--chart-2)"}/>)}
          </Scatter>
        </ScatterChart>
      </ChartContainer>:<p className="text-muted-foreground">No credit and success data available.</p>}
      <p className="text-xs text-muted-foreground">{rows.length-known.length} customers without complete credit and success data.</p></CardContent>
    </Card>
    <Card className="gap-3 py-4 shadow-none"><CardHeader className="px-4"><CardTitle className="text-base">Contribution by customer</CardTitle><CardDescription>Customers ranked by contribution.</CardDescription></CardHeader>
      <CardContent className="px-4">{values.length?<div className="max-h-80 overflow-y-auto"><ChartContainer config={config} className="aspect-auto w-full" style={{height:Math.max(240,values.length*25)}}>
        <BarChart data={values} layout="vertical" margin={{left:4,right:16,top:4,bottom:4}}>
          <CartesianGrid horizontal={false}/>
          <XAxis type="number" tickFormatter={n=>money(Number(n))}/>
          <YAxis type="category" dataKey="name" width={105} interval={0}/>
          <ChartTooltip content={<ChartTooltipContent formatter={value=>money(Number(value))}/>}/>
          <Bar dataKey="contribution" radius={3} animationDuration={200}>{values.map(r=><Cell key={r.id} fill={r.contribution!=null&&r.contribution<0?"var(--chart-2)":"var(--chart-1)"}/>)}</Bar>
        </BarChart>
      </ChartContainer></div>:<p className="text-muted-foreground">Missing data</p>}</CardContent>
    </Card>
  </div>;
}
