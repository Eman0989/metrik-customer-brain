"use client";
import { Button } from "@ui/components/ui/button";
export default function GlobalError({reset}:{error:Error;reset:()=>void}) {
  return <html lang="en" className="dark"><body><main className="flex flex-col items-start gap-3 p-6"><h1 className="text-base font-semibold">Unable to load Metrik</h1><p>Dashboard data is currently unavailable.</p><Button variant="outline" onClick={reset}>Try again</Button></main></body></html>;
}
