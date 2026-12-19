"use client";
import { Button } from "@ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@ui/components/ui/card";
export default function ErrorPage({reset}:{error:Error;reset:()=>void}) {
  return <Card className="gap-4 shadow-none"><CardHeader><CardTitle>Unable to load Metrik</CardTitle><CardDescription>Dashboard data is currently unavailable.</CardDescription></CardHeader><CardContent><Button variant="outline" onClick={reset}>Try again</Button></CardContent></Card>;
}
