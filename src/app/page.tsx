import { catalogProgress } from "@/server/unlock";
import { completedMap } from "@/server/store";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const catalog = catalogProgress(completedMap("lesson"), completedMap("slice"));
  return (
    <main>
      <h1>Practice</h1>
      <p className="muted">
        Read the staff, play the piano or the on-screen keyboard, then continue.
        The tutor stays quiet until the tutor slice lands.
      </p>
      <section className="panel">
        <h2>Reading</h2>
        <div className="grid">
          {catalog.lessons.map((lesson) => (
            <article className="card" key={lesson.id}>
              <strong>{lesson.title}</strong>
              <div className="muted">
                {lesson.passed ? "Passed" : lesson.open ? "Open" : "Locked"}
              </div>
              {lesson.open ? <a href={`/lesson/${lesson.id}`}>Open lesson</a> : null}
            </article>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Ode to Joy</h2>
        <div className="grid">
          {catalog.slices.map((slice) => (
            <article className="card" key={slice.id}>
              <strong>{slice.title}</strong>
              <div className="muted">
                {slice.passed ? "Passed" : slice.open ? "Open" : "Locked"}
              </div>
              {slice.open ? <a href={`/slice/${slice.id}`}>Open slice</a> : null}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
