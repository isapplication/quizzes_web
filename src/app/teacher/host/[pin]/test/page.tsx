"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { HostScreen } from "@/components/live/HostScreen";
import { api } from "@/lib/api";
import { MeProvider } from "@/lib/me";
import { useLocale } from "@/lib/useLocale";

interface TestTicket {
  userId: string;
  name: string;
  ticket: string;
}

const MAX_TEST_STUDENTS = 4;

/**
 * A teacher's self-test of one game: the classroom screen on the left and, on the right, up to four test students the
 * teacher names and plays by hand, each in its own frame with its own connection. Reached from "Test it yourself" on a
 * quiz; the test students are guests, so nothing is saved against a real student.
 */
export default function SelfTestPage() {
  const { t } = useLocale({ applyToPage: false });
  return (
    <MeProvider>
      <div className="selftest">
        <div className="selftest-host"><HostScreen t={t} /></div>
        <TestStudents />
      </div>
    </MeProvider>
  );
}

function TestStudents() {
  const { pin } = useParams<{ pin: string }>();
  const [names, setNames] = useState(["Test student 1", "Test student 2"]);
  const [devices, setDevices] = useState<TestTicket[]>([]);
  const [cometdUrl, setCometdUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const typed = names.map((n) => n.trim()).filter(Boolean);
    if (typed.length === 0) {
      setError("Type the name of at least one test student.");
      document.getElementById("selftest-name-0")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const host = await api<{ cometdUrl: string }>(`/api/v1/live/games/${pin}/host`);
      setCometdUrl(host.cometdUrl);
      setDevices(await api<TestTicket[]>(`/api/v1/live/games/${pin}/test-players`, { method: "POST", body: { names: typed } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "The test students could not join. Start the test again from the quiz.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="selftest-side" aria-label="Test students">
      <h2>Test it yourself</h2>
      {devices.length === 0 ? (
        <form className="stack" onSubmit={join} noValidate>
          <p className="hint">
            Name one to {MAX_TEST_STUDENTS} test students. They join this game here, and you answer for each of them
            while the classroom screen runs beside them. Nothing is saved against a real student.
          </p>
          {names.map((n, i) => (
            <div className="field" key={i}>
              <label htmlFor={"selftest-name-" + i}>Test student {i + 1}</label>
              <input id={"selftest-name-" + i} type="text" value={n} maxLength={20} autoComplete="off"
                aria-invalid={error !== null && i === 0 ? true : undefined} aria-describedby={error ? "selftest-error" : undefined}
                onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} />
            </div>
          ))}
          {names.length < MAX_TEST_STUDENTS && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNames([...names, ""])}>Add another student</button>
          )}
          {error && <p id="selftest-error" className="alert alert-danger" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary">{busy ? "Joining…" : "Join as these students"}</button>
        </form>
      ) : (
        <>
          <p className="hint">Press Start game on the classroom screen, then tap an answer in each student below.</p>
          {devices.map((d) => (
            <section key={d.userId} className="selftest-device">
              <h3>{d.name}</h3>
              <iframe title={"Test student " + d.name}
                src={`/play/sim#${new URLSearchParams({ t: d.ticket, u: cometdUrl, p: pin, n: d.name }).toString()}`} />
            </section>
          ))}
        </>
      )}
    </aside>
  );
}
