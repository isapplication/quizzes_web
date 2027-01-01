"use client";

import "@/theme/houses.css";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { House, HouseSetUp } from "@/lib/houses";
import { useSay } from "@/lib/say";

/** The school's houses for the people page; empty at a school without any, and then the page shows nothing about houses. */
export function useSchoolHouses(): House[] {
  const [houses, setHouses] = useState<House[]>([]);
  useEffect(() => { api<HouseSetUp>("/api/v1/admin/houses").then((setUp) => setHouses(setUp.houses)).catch(() => undefined); }, []);
  return houses;
}

/** One student's house, chosen in their row of the people list. */
export function HousePicker({ userId, name, houseId, houses }: { userId: string; name: string; houseId: number | null; houses: House[] }) {
  const say = useSay();
  const [chosen, setChosen] = useState(houseId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setChosen(houseId), [houseId]);

  async function choose(next: number | null) {
    const before = chosen;
    setChosen(next);
    setSaving(true);
    setError(null);
    try {
      await api("/api/v1/admin/houses/students/" + userId, { method: "PUT", body: { houseId: next } });
      toast(say("{name}'s house was saved.", { name }));
    } catch (e) {
      setChosen(before);
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save the house. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <select className="house-pick" aria-label={say("House of {name}", { name })} value={chosen ?? ""} aria-busy={saving}
              onChange={(e) => void choose(e.target.value ? Number(e.target.value) : null)}>
        <option value="">{say("No house")}</option>
        {houses.map((house) => <option key={house.id} value={house.id ?? ""}>{house.name}</option>)}
      </select>
      {error && <p className="field-error" role="alert">{say.known(error)}</p>}
    </>
  );
}
