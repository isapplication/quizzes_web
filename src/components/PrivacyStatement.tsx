import { dpaBlocks, PrivacyPage, shortDate } from "@/lib/privacy";

/** Its title, for a page that shows it above the statement. */
export const privacyTitle = (page: PrivacyPage) => "How " + page.schoolName + " uses student data in Quiz";

/**
 * The school's privacy page (differentiators-wave1-plan.md, F8b), as the API wrote it from the school's real settings.
 * The same component shows it to the school's admins and on the public page; it prints on its own.
 */
export function PrivacyStatement({ page, children, inPage = false, titled = true }: {
  page: PrivacyPage; children?: React.ReactNode;
  /** Inside a page that already has its own h1: the title becomes an h2 and the sections h3. */
  inPage?: boolean;
  /** False where the page shows the title itself, with the id "privacy-title". */
  titled?: boolean;
}) {
  const Title = inPage ? "h2" : "h1";
  const Heading = inPage ? "h3" : "h2";
  return (
    <article className="card stack privacy-doc" aria-labelledby="privacy-title">
      <div className="stack">
        {titled && <Title id="privacy-title">{privacyTitle(page)}</Title>}
        <p className="privacy-meta">Written from the school&apos;s settings on {shortDate(page.writtenAt)}.</p>
      </div>
      {page.sections.map((s) => (
        <section key={s.id} className="stack" aria-labelledby={"privacy-" + s.id}>
          <Heading id={"privacy-" + s.id}>{s.title}</Heading>
          {s.lines.length === 1 ? <p>{s.lines[0]}</p> : (
            <ul>{s.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          )}
        </section>
      ))}
      {children}
    </article>
  );
}

/** The agreement's text, rendered as React text (never as HTML). */
export function DpaText({ text, labelledBy }: { text: string; labelledBy?: string }) {
  const blocks = dpaBlocks(text);
  const out: React.ReactNode[] = [];
  let items: React.ReactNode[] = [];
  const flush = () => {
    if (items.length) out.push(<ol key={"ol" + out.length}>{items}</ol>);
    items = [];
  };
  blocks.forEach((b, i) => {
    const content = b.spans.map((s, j) => (s.bold ? <strong key={j}>{s.text}</strong> : <span key={j}>{s.text}</span>));
    if (b.kind === "item") {
      items.push(<li key={i}>{content}</li>);
      return;
    }
    flush();
    out.push(b.kind === "heading" ? <h3 key={i}>{content}</h3> : <p key={i}>{content}</p>);
  });
  flush();
  return <div className="dpa-text" tabIndex={0} role="region" aria-labelledby={labelledBy}>{out}</div>;
}
