"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, ChevronRight, Info, ListFilter, Search, X } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@ui/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuGroup,
} from "@ui/components/ui/dropdown-menu";
import { Button } from "@ui/components/ui/button";
import { Input } from "@ui/components/ui/input";
import { action, pillars, title, slug, type Row } from "./presentation";
import s from "./views.module.css";
export function Hint({ label, missing = false }: { label: string; missing?: boolean }) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <button type="button" className={s.hint} aria-label={label}>
          {missing ? "—" : <Info size={13} aria-hidden />}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 motion-reduce:animate-none">{label}</TooltipContent>
    </Tooltip>
  );
}
export function Signal({ name }: { name: string }) {
  return (
    <span className={s.signal} data-tone={slug(name)}>
      <i />
      {title(name) || "Unassigned"}
    </span>
  );
}
function Amount({ row: r }: { row: Row }) {
  return (
    <span className={s.num} data-loss={r.cents != null && r.cents < 0}>
      <span className="sr-only">Contribution </span>
      {r.amount ?? <Hint missing label="Required revenue or cost data is missing" />}
      {r.status === "cancelled" && r.amount && <small>Historical</small>}
    </span>
  );
}
function Name({ row: r, industry = false }: { row: Row; industry?: boolean }) {
  return (
    <Link className={s.name} href={"/customers/" + r.id}>
      <span>{r.name}</span>
      {industry && <small>{r.industry ?? "Industry unavailable"}</small>}
    </Link>
  );
}
export function Queue({ rows }: { rows: Row[] }) {
  const [tab, choose] = useState("All"),
    [all, show] = useState(false);
  const matches = (x: string) => rows.filter((r) => x === "All" || x === r.pillar);
  const list = matches(tab);
  return (
    <section>
      <div className={s.line}>
        <h2>Priority accounts</h2>
        <Link href="/intelligence">All recommendations ↗</Link>
      </div>
      <div role="group" className={s.tabs} aria-label="Filter priorities">
        {["All", ...pillars].map((x) => (
          <button
            type="button"
            key={x}
            aria-pressed={x === tab}
            onClick={() => {
              choose(x);
              show(false);
            }}
          >
            {title(x)} <span>{matches(x).length}</span>
          </button>
        ))}
      </div>
      <div key={tab} className={s.queue + " reveal"} role="list" aria-label="Customer priorities">
        <div className={s.labels} role="presentation">
          <span>Customer</span>
          <span>Signal</span>
          <span className={s.num}>Monthly contribution</span>
          <span>Next action</span>
        </div>
        {list.slice(0, all ? undefined : 6).map((r) => (
          <div className={s.row} role="listitem" key={r.id}>
            <Name row={r} />
            <Signal name={r.pillar} />
            <Amount row={r} />
            <span className={s.action}>{action(r.pillar)}</span>
            <ChevronRight aria-hidden />
          </div>
        ))}
      </div>
      {!list.length && <p>No current priorities</p>}
      {list.length > 6 && (
        <button type="button" className={s.more} aria-expanded={all} onClick={() => show(!all)}>
          {all ? "Show less" : tab === "All" ? "All customers" : "View all " + list.length}
        </button>
      )}
    </section>
  );
}
export function Directory({ rows }: { rows: Row[] }) {
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  function update(k: string, v: string) {
    const url = new URL(location.href);
    if (v) url.searchParams.set(k, v);
    else url.searchParams.delete(k);
    window.history.replaceState(null, "", url);
  }
  const filters = [
    ["status", "Status", ["active", "cancelled"]],
    ["industry", "Industry", [...new Set(rows.flatMap((r) => (r.industry ? [r.industry] : [])))].sort()],
    ["pillar", "Action", pillars],
  ] as const;
  const count = filters.filter(([k]) => get(k)).length;
  const sort = get("sort");
  const [query, setQuery] = useState(get("search"));
  useEffect(() => {
    const sync = () => setQuery(new URL(location.href).searchParams.get("search") ?? "");
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const list = rows.filter(
    (r) =>
      r.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      filters.every(([k]) => !get(k) || r[k] === get(k)),
  );
  const value = (r: Row) => (sort === "success" ? r.rate : r.cents);
  if (sort) list.sort((a, b) => (value(b) ?? -Infinity) - (value(a) ?? -Infinity));
  return (
    <div className={s.page}>
      <div className={s.tools}>
        <label>
          <Search size={16} />
          <Input
            placeholder="Search customers…"
            aria-label="Search customers"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              update("search", e.target.value);
            }}
          />
        </label>
        <span className={s.mobileCount} aria-live="polite">
          {list.length} {list.length === 1 ? "customer" : "customers"}
        </span>
        {(count > 0 || sort || query) && (
          <button
            aria-label="Reset filters and search"
            onClick={() => {
              setQuery("");
              history.replaceState(null, "", location.pathname);
            }}
          >
            <X size={15} />
            <span>Reset</span>
          </button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <ListFilter />
              Filter{count > 0 && " · " + count}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 motion-reduce:animate-none">
            {filters.map(([k, label, options]) => (
              <DropdownMenuGroup key={k}>
                <DropdownMenuLabel className="text-xs text-muted-foreground">{label}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={get(k)} onValueChange={(v) => update(k, v)}>
                  {["", ...options].map((x) => (
                    <DropdownMenuRadioItem key={x} value={x}>
                      {x ? title(x[0].toUpperCase() + x.slice(1)) : "All"}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <ArrowUpDown />
              {sort === "success" ? "Task success" : sort === "contribution" ? "Contribution" : "Sort"}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="motion-reduce:animate-none">
            <DropdownMenuRadioGroup value={sort} onValueChange={(v) => update("sort", v)}>
              <DropdownMenuRadioItem value="">Default order</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="success">Task success ↓</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="contribution">Contribution ↓</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div
        key={list.map((r) => r.id).join("-")}
        className={s.directory + " reveal"}
        role="list"
        aria-label="Customer directory"
      >
        <div className={s.labels} role="presentation">
          <span aria-live="polite">Customer ({list.length})</span>
          <span>Status</span>
          <span className={s.num}>Task success</span>
          <span className={s.num}>Contribution</span>
          <span>Action</span>
        </div>
        {list.map((r) => (
          <div className={s.row} role="listitem" key={r.id}>
            <Name row={r} industry />
            <Signal
              name={
                r.status === "active"
                  ? "Active"
                  : r.status === "cancelled"
                    ? "Cancelled"
                    : "Insufficient data"
              }
            />
            <span className={s.num}>
              <span className="sr-only">Task success </span>
              {r.success ?? <Hint missing label="Insufficient task data" />}
            </span>
            <Amount row={r} />
            <Signal name={r.pillar} />
            <ChevronRight aria-hidden />
          </div>
        ))}
      </div>
      {!list.length && <p>No matching customers. Reset filters to see all accounts.</p>}
    </div>
  );
}
