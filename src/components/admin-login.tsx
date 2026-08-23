"use client";

import { LockKeyhole } from "lucide-react";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function AdminLogin() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: data.get("password") }) });
    if (!response.ok) { const body = await response.json().catch(() => ({ error: "Login failed" })) as { error?: string }; setError(body.error ?? "Login failed"); setLoading(false); return; }
    router.refresh();
  }
  return <form className="admin-login card" onSubmit={submit}><LockKeyhole size={24} /><p className="eyebrow">Protected workspace</p><h1>Content desk</h1><p>Use the single-bartender admin password configured on the server.</p><label>Password<input type="password" name="password" required minLength={12} maxLength={256} autoComplete="current-password" /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-full" disabled={loading}>{loading ? "Checking…" : "Enter content desk"}</button></form>;
}
