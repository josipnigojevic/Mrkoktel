"use client";
import { useRouter } from "next/navigation";
export function AdminLogout() { const router = useRouter(); return <button className="button button-secondary button-small" onClick={async () => { await fetch("/api/admin/logout", { method: "POST" }); router.refresh(); }}>Sign out</button>; }
