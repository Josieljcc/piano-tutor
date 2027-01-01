import Link from "next/link";
import { CatalogRefresh } from "@/components/CatalogRefresh";
import { readProgress } from "@/server/store";
import { practiceCatalog, type PracticeItem } from "@/server/unlock";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const catalog = practiceCatalog(readProgress());
  return (
    <main>
      <CatalogRefresh />
      <h1>Practice</h1>
      <p className="muted">
        Read the staff, play the piano or the on-screen keyboard, then continue.
        The tutor stays quiet until the phrase ends.
      </p>
      <p>Next work: {catalog.nextWork ?? "All current work is passed."}</p>
      <section className="panel">
        <h2>Reading</h2>
        <div className="grid cards">
          {catalog.lessons.map((lesson) => (
            <PracticeCard
              key={lesson.id}
              item={lesson}
              next={catalog.nextWorkId === lesson.id}
              href={`/lesson/${lesson.id}`}
              action="Open lesson"
            />
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Ode to Joy</h2>
        <div className="grid cards">
          {catalog.slices.map((slice) => (
            <PracticeCard
              key={slice.id}
              item={slice}
              next={catalog.nextWorkId === slice.id}
              href={`/slice/${slice.id}`}
              action="Open slice"
            />
          ))}
        </div>
      </section>
    </main>
  );
}

function PracticeCard({
  item,
  next,
  href,
  action,
}: {
  item: PracticeItem;
  next: boolean;
  href: string;
  action: string;
}) {
  return (
    <article className={next ? "card next" : "card"}>
      <strong>{item.title}</strong>
      <div className="muted">
        {item.passed ? "Passed" : item.open ? "Open" : "Locked"}
      </div>
      <div className="muted">
        {item.attempts} {item.attempts === 1 ? "attempt" : "attempts"}
        {" · "}
        Best {Math.round(item.bestScore * 100)}%
      </div>
      {item.lockReason ? <div className="muted">{item.lockReason}</div> : null}
      {item.open ? <Link href={href}>{action}</Link> : null}
    </article>
  );
}
