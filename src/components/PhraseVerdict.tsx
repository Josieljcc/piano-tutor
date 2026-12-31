import { passed, score, type Status } from "@/server/judge/rules";

export function PhraseVerdict({ results }: { results: Status[] }) {
  return (
    <p>
      {passed(results) ? "Passed" : "Not passed"} ·{" "}
      {Math.round(score(results) * 100)} percent on time
    </p>
  );
}
