import Link from "next/link";
import { CatalogRefresh } from "@/components/CatalogRefresh";
import { catalogProgress } from "@/server/unlock";
import { completedMap } from "@/server/store";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const catalog = catalogProgress(completedMap("lesson"), completedMap("slice"));
  const nextLesson = catalog.lessons.find(
    (lesson) => lesson.open && !lesson.passed,
  );
  const nextSlice = nextLesson
    ? undefined
    : catalog.slices.find((slice) => slice.open && !slice.passed);
  return (
    <main>
      <CatalogRefresh />
      <h1>Practice</h1>
      <p className="muted">
        Read the staff, play the piano or the on-screen keyboard, then continue.
        The tutor stays quiet until the phrase ends.
      </p>
      <section className="panel">
        <h2>Reading</h2>
        <div className="grid cards">
          {catalog.lessons.map((lesson) => (
            <article
              className={
                nextLesson?.id === lesson.id ? "card next" : "card"
              }
              key={lesson.id}
            >
              <strong>{lesson.title}</strong>
              <div className="muted">
                {lesson.passed ? "Passed" : lesson.open ? "Open" : "Locked"}
              </div>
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
              className={nextSlice?.id === slice.id ? "card next" : "card"}
              key={slice.id}
            >
              <strong>{slice.title}</strong>
              <div className="muted">
                {slice.passed ? "Passed" : slice.open ? "Open" : "Locked"}
              </div>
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
