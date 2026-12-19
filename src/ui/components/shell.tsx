"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Layers,
  Target,
  Send,
  SlidersHorizontal,
  Sparkles,
  ChartColumn,
} from "lucide-react";
import type { Meta } from "@ui/lib/metrik/types";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
} from "@ui/components/ui/sidebar";
import { Button } from "@ui/components/ui/button";
import { Badge } from "@ui/components/ui/badge";

const Chat = dynamic(() => import("./chat-panel"));
const links = [
  ["/", "Overview", LayoutDashboard],
  ["/customers", "Customer Brain", Users],
  ["/intelligence", "Intelligence", Layers],
  ["/reverse-icp", "Reverse ICP", Target],
  ["/outbound", "Outbound", Send],
  ["/simulator", "Simulator", SlidersHorizontal],
  ["/impact", "Business impact", ChartColumn],
] as const;

export function Shell({ children, meta }: { children: React.ReactNode; meta: Meta }) {
  const path = usePathname();
  const [consult, setConsult] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const root = document.getElementById("main-content");
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
      const surface = event.target.closest<HTMLElement>("[data-light]");
      if (!surface) return;
      const bounds = surface.getBoundingClientRect();
      root?.style.setProperty("--mx", event.clientX - bounds.left + "px");
      root?.style.setProperty("--my", event.clientY - bounds.top + "px");
    };
    window.addEventListener("pointermove", move, { passive: true });
    const handleKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === "j") {
        event.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("pointermove", move);
    };
  }, []);
  const title =
    links.find(([href]) => href === path || (href !== "/" && path.startsWith(href + "/")))?.[1] ?? "Overview";
  return (
    <SidebarProvider style={{ "--sidebar-width": "220px" } as React.CSSProperties}>
      <a href="#main-content" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <Sidebar collapsible="offcanvas">
        <SidebarHeader>
          <Link href="/" className="flex items-center gap-2 px-2 py-2 font-semibold">
            <Layers className="size-4 shrink-0" />
            Metrik
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu className="px-2">
            {links.map(([href, label, Icon]) => {
              const active = path === href || (href !== "/" && path.startsWith(href + "/"));
              return (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    asChild
                    isActive={active}
                    className="data-[active=true]:border-l-2 data-[active=true]:border-foreground"
                  >
                    <Link
                      data-testid={href === "/customers" ? "customers-nav" : undefined}
                      href={
                        href === "/simulator" && path.startsWith("/customers/")
                          ? href + "?customer=" + path.split("/")[2]
                          : href
                      }
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon aria-hidden="true" />
                      <span>{href === "/customers" ? "Customers" : label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b px-6 py-2">
          <div className="flex items-center gap-2">
            <SidebarTrigger />
            <h1 className="text-base font-semibold">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground lg:inline">
              {meta.period && /^\d{4}-(0[1-9]|1[0-2])$/.test(meta.period)
                ? new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(new Date(meta.period + "-01T00:00:00Z"))
                : meta.period}
            </span>
            <Badge variant="outline" className="text-muted-foreground">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-muted-foreground" />
              <span title="Synthetic accounts for demonstration">Demo data</span>
            </Badge>
            <Button
              className={open ? "hidden" : ""}
              variant="ghost"
              size="sm"
              onClick={() => {
                setConsult(true);
                setOpen(true);
              }}
            >
              Consultant
            </Button>
            <Button
              variant="ghost"
              size="sm"
              id="analyst-shortcut"
              className="text-muted-foreground"
              onClick={() => {
                setConsult(false);
                setOpen(true);
              }}
            >
              <Sparkles data-icon="inline-start" />
              Ask Metrik
              {path.startsWith("/customers/") && (
                <span className="hidden lg:inline">about this customer</span>
              )}
            </Button>
          </div>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[1400px] p-6">
          {children}
        </main>
      </SidebarInset>
      <Chat path={path} initial={consult} change={setConsult} open={open} toggle={setOpen} />
    </SidebarProvider>
  );
}
