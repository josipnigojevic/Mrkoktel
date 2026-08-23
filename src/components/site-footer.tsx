import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div>
          <Link className="wordmark footer-wordmark" href="/"><span>MR</span><i aria-hidden="true" /><span>KOKTEL</span></Link>
          <p>High-confidence procedural cocktail design. No runtime AI. No invented history.</p>
        </div>
        <div className="footer-links">
          <Link href="/method">How it works</Link>
          <Link href="/method#sources">Sources</Link>
          <Link href="/admin">Admin</Link>
          <a href="/api/health/live">System health</a>
        </div>
        <p className="footer-fineprint">Formulations are references and estimates. Taste, measure, and serve responsibly.</p>
      </div>
    </footer>
  );
}
