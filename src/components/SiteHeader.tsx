import { Link } from "@tanstack/react-router";
import { Waves, Menu } from "lucide-react";
import { useState } from "react";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/report", label: "Report Hazard" },
  { to: "/map", label: "Incident Map" },
  { to: "/incidents", label: "Incidents" },
  { to: "/reports", label: "Reports" },
  { to: "/social-media", label: "Social Media" },
  { to: "/about", label: "About" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="tide-bg flex size-9 items-center justify-center rounded-lg">
            <Waves className="size-5" />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-base font-semibold">OceanSentinel</span>
            <span className="block text-[11px] tracking-wide text-muted-foreground uppercase">
              Hazard Monitoring
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              activeProps={{ className: "bg-secondary text-foreground" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          aria-label="Toggle navigation"
          onClick={() => setOpen((v) => !v)}
          className="rounded-md border border-border p-2 lg:hidden"
        >
          <Menu className="size-4" />
        </button>
      </div>

      {open && (
        <nav className="border-t border-border/70 px-4 pb-3 lg:hidden">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
              activeProps={{ className: "text-foreground" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
