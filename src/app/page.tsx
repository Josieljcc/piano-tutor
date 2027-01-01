import Link from "next/link";
import { CatalogRefresh } from "@/components/CatalogRefresh";
import { readProgress } from "@/server/store";
import { practiceCatalog } from "@/server/unlock";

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
      <p>
        Next work: {catalog.nextWork ?? "All current work is passed."}
      </p>
      <section className="panel">
        <h2>Reading</h2>
        <div className="grid cards">
          {catalog.lessons.map((lesson) => (
            <article
              className={
                catalog.nextWork === lesson.title ? "card next" : "card"
              }
              key={lesson.id}
            >
              <strong>{lesson.title}</strong>
              <div className="muted">
                {lesson.passed ? "Passed" : lesson.open ? "Open" : "Locked"}
              </div>
              <div className="muted">
                {lesson.attempts} {lesson.attempts === 1 ? "attempt" : "attempts"}
                {" · "}
                Best {Math.round(lesson.bestScore * 100)}%
              </div>
              {lesson.lockReason ? (
                <div className="muted">{lesson.lockReason}</div>
              ) : null}
              {lesson.open ? (
                <Link href={`/lesson/${lesson.id}`}>Open lesson</Link>
              ) : null}
            </article>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Ode to Joy</h2>
        <div className="grid cards">
          {catalog.slices.map((slice) => (
            <article
              className={catalog.nextWork === slice.title ? "card next" : "card"}
              key={slice.id}
            >
              <strong>{slice.title}</strong>
              <div className="muted">
                {slice.passed ? "Passed" : slice.open ? "Open" : "Locked"}
              </div>
              <div className="muted">
                {slice.attempts} {slice.attempts === 1 ? "attempt" : "attempts"}
                {" · "}
                Best {Math.round(slice.bestScore * 100)}%
              </div>
              {slice.lockReason ? (
                <div className="muted">{slice.lockReason}</div>
              ) : null}
              {slice.open ? (
                <Link href={`/slice/${slice.id}`}>Open slice</Link>
              ) : null}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
