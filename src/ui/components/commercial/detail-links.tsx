"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

function reveal() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  for (let node: HTMLElement | null = target; node; node = node.parentElement) {
    if (node instanceof HTMLDetailsElement) node.open = true;
  }
  target.scrollIntoView({ block: "nearest" });
}
export function DetailLinks() {
  const path = usePathname();
  useEffect(() => {
    function visit() {
      if (location.hash === "#ask-metrik") document.getElementById("analyst-shortcut")?.click();
      else reveal();
    }
    const repeat = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a")?.getAttribute("href") === "#evidence")
        document.getElementById("evidence")?.setAttribute("open", "");
    };
    document.addEventListener("click", repeat);
    visit();
    window.addEventListener("hashchange", visit);
    return () => {
      document.removeEventListener("click", repeat);
      window.removeEventListener("hashchange", visit);
    };
  }, [path]);
  return null;
}
export function Ask() {
  return <button onClick={() => document.getElementById("analyst-shortcut")?.click()}>Ask Metrik</button>;
}
