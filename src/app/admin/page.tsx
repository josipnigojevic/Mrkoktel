import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Database, FileSearch, Network, Wine } from "lucide-react";
import { AdminLogin } from "@/components/admin-login";
import { AdminLogout } from "@/components/admin-logout";
import { getAdminKnowledgeStats } from "@/library/admin-stats";
import { isAdminAuthenticated } from "@/security/admin-auth";

export const metadata: Metadata = { title: "Content desk", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdminAuthenticated())) return <section className="admin-login-section"><div className="container"><AdminLogin /></div></section>;
  const stats = await getAdminKnowledgeStats();
  return <><header className="page-top"><div className="container admin-title-row"><div><p className="eyebrow">Protected admin</p><h1>Content desk</h1><p className="lede">Review sources and staged imports before they become generator knowledge.</p></div><AdminLogout /></div></header><section className="page-section admin-section"><div className="container">
    <div className="admin-stats"><article className="card"><Wine size={18} /><span>Reference formulations</span><b>{stats.formulations}</b><small>{stats.mode === "postgresql" ? "database records" : "embedded review set"}</small></article><article className="card"><Database size={18} /><span>Ingredient profiles</span><b>{stats.ingredients}</b><small>{stats.mode === "postgresql" ? "database records" : "embedded review set"}</small></article><article className="card"><Network size={18} /><span>PDF pair candidates</span><b>{stats.flavorCandidates}</b><small>{stats.openImportIssues} open import issues</small></article><article className="card"><FileSearch size={18} /><span>IBA staging records</span><b>{stats.ibaStaged}</b><small>{stats.mode === "postgresql" ? "current database" : "observed web corpus"}</small></article></div>
    <div className="admin-grid"><section className="card admin-queue"><div><p className="eyebrow">Import review</p><h2>Nothing enters silently.</h2><p>Run CLI importers to stage source snapshots. Unresolved names, unsupported units, suspicious quantities, duplicates and parser drift remain visible as issues.</p></div><div className="queue-lines"><span><CheckCircle2 size={15} /><b>Raw source snapshots</b><em>content-addressed</em></span><span><AlertTriangle size={15} /><b>Flavor relationship promotion</b><em>human decision</em></span><span><AlertTriangle size={15} /><b>Unresolved IBA ingredients</b><em>review queue</em></span></div><Link href="/method#sources">Review source policy <ArrowRight size={14} /></Link></section><section className="card admin-queue"><div><p className="eyebrow">Management scope</p><h2>Relational, not frontend data.</h2><p>The PostgreSQL schema manages cocktail identities, formulations, nested preparations, ingredients, aliases, properties, relationships, archetype revisions, import runs and generation records.</p></div><p className="fineprint">The embedded catalog keeps local builds inspectable. In the Docker production profile, readiness requires PostgreSQL and migrations before the app starts.</p></section></div>
  </div></section></>;
}
