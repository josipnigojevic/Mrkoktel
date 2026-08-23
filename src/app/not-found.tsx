import Link from "next/link";
import { ArrowLeft } from "lucide-react";
export default function NotFound() { return <section className="not-found"><div><p className="eyebrow">404 · Missing ingredient</p><h1>That glass is empty.</h1><p>The record may not be in this dataset release, or its address changed.</p><Link className="button" href="/"><ArrowLeft size={15} /> Return home</Link></div></section>; }
