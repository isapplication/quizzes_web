"use client";

import "@/theme/houses.css";
import { Plus, Shuffle, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { HouseBadge } from "@/components/houses/HouseBadge";
import { HouseStandingsCard } from "@/components/houses/HouseStandings";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { byName } from "@/lib/classGroups";
import { FEWEST_HOUSES, type House, HOUSE_COLORS, HOUSE_SIGNS, type HouseColor, type HouseSetUp, type HouseSign, LONGEST_HOUSE_NAME, MOST_HOUSES, withLook, withNewHouse } from "@/lib/houses";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";

const HOUSES = "/api/v1/admin/houses";

/** Houses: a school admin names them, puts students in them, and sees how they stand. */
export default function AdminHousesPage() {
  return (
    <AppFrame>
      <AdminHouses />
    </AppFrame>
  );
}

function AdminHouses() {
  const say = useSay();
  const me = useMe();
  const allowed = isSchoolAdmin(me) && !isIndependent(me);
  const [setUp, setSetUp] = useState<HouseSetUp | null>(null);
  const [changes, setChanges] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!allowed) return;
    api<HouseSetUp>(HOUSES).then(setSetUp)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the houses."));
  }, [allowed]);

  if (!allowed) return <div className="alert alert-danger">{say("Houses are for your school's IS Quiz admins.")}</div>;
  const changed = (next: HouseSetUp) => { setSetUp(next); setChanges((n) => n + 1); };
  return (
    <div className="stack">
      <PageHeader title={say("Houses")} description={say("Put your students in houses that collect points together all through the school year. Students see their own house and how the houses stand, never a list of people.")} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!setUp && !error && <LoadingState label={say("Loading the houses")} />}
      {setUp && <SetUpForm setUp={setUp} onSaved={changed} />}
      {setUp && setUp.houses.length > 0 && <StudentsInHouses setUp={setUp} onMoved={changed} />}
      {setUp?.on && <HouseStandingsCard changes={changes} />}
    </div>
  );
}

function SetUpForm({ setUp, onSaved }: { setUp: HouseSetUp; onSaved: (next: HouseSetUp) => void }) {
  const say = useSay();
  const id = useId();
  const [confirm, confirmDialog] = useConfirm();
  const [on, setOn] = useState(setUp.on);
  const [yearStart, setYearStart] = useState(setUp.yearStart ?? "");
  const [houses, setHouses] = useState<House[]>(() => (setUp.houses.length > 0 ? setUp.houses : withNewHouse(withNewHouse([]))));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const change = (index: number, house: House) => setHouses((all) => all.map((one, i) => (i === index ? house : one)));

  const send = (removeStudents: boolean) =>
    api<HouseSetUp>(HOUSES, { method: "PUT", body: { on, yearStart: yearStart || null, houses, removeStudents } });

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    try {
      let saved: HouseSetUp;
      try {
        saved = await send(false);
      } catch (refused) {
        if (!(refused instanceof ApiError) || refused.code !== "house_has_students") throw refused;
        const sure = await confirm({ title: say("Remove a house that has students?"), message: refused.message, confirmLabel: say("Remove the house"), danger: true });
        if (!sure) return;
        saved = await send(true);
      }
      setHouses(saved.houses);
      onSaved(saved);
      toast(say("The houses were saved."));
    } catch (failed) {
      setProblem(failed instanceof ApiError ? failed.message : "IS Quiz could not save the houses. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card house-form" aria-labelledby={id} onSubmit={save}>
      <h2 id={id}>{say("Set up the houses")}</h2>
      <label className="check">
        <input type="checkbox" name="on" checked={on} onChange={(e) => setOn(e.target.checked)} />
        <span>{say("Show the houses to students and teachers")}</span>
      </label>
      <div>
        <FloatingInput label={say("First day of the house year")} type="date" name="yearStart" floated required={on} value={yearStart}
                       aria-describedby={id + "-year"} onChange={(e) => setYearStart(e.target.value)} />
        <p className="hint" id={id + "-year"}>{say("Questions answered from this day on count. The standings start again on the same day every year.")}</p>
      </div>
      <ul className="house-rows">
        {houses.map((house, i) => (
          <li key={house.id ?? "new-" + i}>
            <fieldset className="house-row">
              <legend><HouseBadge house={{ ...house, name: house.name.trim() || say("House {n}", { n: i + 1 }) }} /></legend>
              <FloatingInput label={say("Name")} type="text" name={"name-" + i} required maxLength={LONGEST_HOUSE_NAME} autoComplete="off"
                             value={house.name} onChange={(e) => change(i, { ...house, name: e.target.value })} />
              <FloatingSelect label={say("Colour")} name={"color-" + i} value={house.color}
                              onChange={(e) => setHouses((all) => withLook(all, i, { color: e.target.value as HouseColor }))}>
                {Object.entries(HOUSE_COLORS).map(([value, label]) => <option key={value} value={value}>{say(label)}</option>)}
              </FloatingSelect>
              <FloatingSelect label={say("Shape")} name={"sign-" + i} value={house.sign}
                              onChange={(e) => setHouses((all) => withLook(all, i, { sign: e.target.value as HouseSign }))}>
                {Object.entries(HOUSE_SIGNS).map(([value, label]) => <option key={value} value={value}>{say(label)}</option>)}
              </FloatingSelect>
              {houses.length > FEWEST_HOUSES && (
                <button type="button" className="btn btn-ghost" aria-label={say("Remove {name}", { name: house.name.trim() || say("House {n}", { n: i + 1 }) })}
                        onClick={() => setHouses((all) => all.filter((_, at) => at !== i))}>
                  <Trash2 aria-hidden="true" />{say("Remove")}
                </button>
              )}
            </fieldset>
          </li>
        ))}
      </ul>
      <p className="hint">{say("Each house has its own colour and shape. Choose one another house has, and the two swap.")}</p>
      {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
      <div className="house-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? say("Saving…") : say("Save the houses")}</button>
        {houses.length < MOST_HOUSES && (
          <button type="button" className="btn btn-light" onClick={() => setHouses(withNewHouse)}><Plus aria-hidden="true" />{say("Add a house")}</button>
        )}
      </div>
      {confirmDialog}
    </form>
  );
}

type Moved = { students: number; setUp: HouseSetUp };

function StudentsInHouses({ setUp, onMoved }: { setUp: HouseSetUp; onMoved: (next: HouseSetUp) => void }) {
  const say = useSay();
  const id = useId();
  const [confirm, confirmDialog] = useConfirm();
  const batches = useMemo(() => byName(setUp.batches), [setUp.batches]);
  const [batchCode, setBatchCode] = useState("");
  const [houseId, setHouseId] = useState("");
  const [moving, setMoving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function move(call: () => Promise<Moved>) {
    setMoving(true);
    setProblem(null);
    setDone(null);
    try {
      const { students, setUp: next } = await call();
      onMoved(next);
      setDone(students === 1 ? say("1 student was put in a house.") : say("{n} students were put in a house.", { n: students }));
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "IS Quiz could not move the students. Please try again.");
    } finally {
      setMoving(false);
    }
  }

  async function shareOut() {
    const sure = await confirm({
      title: say("Share out the students without a house?"),
      message: say("{n} students get a house. Nobody who has one is moved, and the houses end as even in size as possible.", { n: setUp.studentsWithoutHouse }),
      confirmLabel: say("Share out evenly"),
    });
    if (sure) await move(() => api<Moved>(HOUSES + "/share-out", { method: "POST" }));
  }

  async function moveBatch(e: FormEvent) {
    e.preventDefault();
    const batch = batches.find((one) => one.code === batchCode);
    const house = setUp.houses.find((one) => String(one.id) === houseId);
    if (!batch || !house) return;
    const sure = await confirm({
      title: say("Put all of {batch} in {house}?", { batch: batch.name, house: house.name }),
      message: say("Students of this batch who are in another house move too."),
      confirmLabel: say("Move the batch"),
    });
    if (sure) await move(() => api<Moved>(HOUSES + "/batches/" + encodeURIComponent(batch.code), { method: "PUT", body: { houseId: house.id } }));
  }

  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say("Students in the houses")}</h2>
      <table className="house-table">
        <caption className="sr-only">{say("Students in the houses")}</caption>
        <thead><tr><th scope="col">{say("House")}</th><th scope="col" className="num">{say("Students")}</th></tr></thead>
        <tbody>
          {setUp.houses.map((house) => (
            <tr key={house.id}><th scope="row"><HouseBadge house={house} /></th><td className="num">{setUp.studentsByHouse[String(house.id)] ?? 0}</td></tr>
          ))}
          <tr><th scope="row">{say("No house")}</th><td className="num">{setUp.studentsWithoutHouse}</td></tr>
        </tbody>
      </table>
      {setUp.studentsWithoutHouse > 0 && (
        <div className="house-actions">
          <button type="button" className="btn btn-primary" disabled={moving} onClick={() => void shareOut()}><Shuffle aria-hidden="true" />{say("Share out evenly")}</button>
        </div>
      )}
      {batches.length > 0 && (
        <form className="house-batch" aria-label={say("Put a whole batch in a house")} onSubmit={moveBatch}>
          <FloatingSelect label={say("Batch")} name="batch" required value={batchCode} onChange={(e) => setBatchCode(e.target.value)}>
            <option value="">{say("Choose a batch")}</option>
            {batches.map((batch) => <option key={batch.code} value={batch.code}>{batch.name}</option>)}
          </FloatingSelect>
          <FloatingSelect label={say("House")} name="house" required value={houseId} onChange={(e) => setHouseId(e.target.value)}>
            <option value="">{say("Choose a house")}</option>
            {setUp.houses.map((house) => <option key={house.id} value={String(house.id)}>{house.name}</option>)}
          </FloatingSelect>
          <button type="submit" className="btn btn-light" disabled={moving}>{say("Move the batch")}</button>
        </form>
      )}
      {done && <p role="status">{done}</p>}
      {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
      <p className="hint">{say("To change one student's house, open People. A file you import there can also name each student's house.")}</p>
      {confirmDialog}
    </section>
  );
}
