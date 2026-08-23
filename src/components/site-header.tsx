"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { useState } from "react";
import { clsx } from "clsx";

const navigation = [
  { href: "/cocktails", label: "Library" },
  { href: "/ingredients", label: "Ingredients" },
  { href: "/create", label: "Create" },
  { href: "/bar", label: "My bar" },
  { href: "/method", label: "Method" }
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="wordmark" href="/" aria-label="Mr Koktel home">
          <span>MR</span><i aria-hidden="true" /><span>KOKTEL</span>
        </Link>
        <nav className={clsx("primary-nav", open && "is-open")} aria-label="Primary navigation">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)} aria-current={pathname.startsWith(item.href) ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
          <Link className="mobile-search-link" href="/cocktails?focus=search" onClick={() => setOpen(false)}><Search size={16} /> Search</Link>
        </nav>
        <div className="header-actions">
          <Link className="icon-button desktop-only" href="/cocktails?focus=search" aria-label="Search cocktails">
            <Search size={18} aria-hidden="true" />
          </Link>
          <Link className="button button-small" href="/create">Design a drink</Link>
          <button
            className="icon-button menu-button"
            type="button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
