"use client";

import "@/theme/houses.css";
import { AppFrame } from "@/components/AppFrame";
import { HouseStandingsCard } from "@/components/houses/HouseStandings";
import { PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";

/** How the school's houses stand: for its students, teachers and admins. */
export default function HousesPage() {
  return (
    <AppFrame>
      <Houses />
    </AppFrame>
  );
}

function Houses() {
  const say = useSay();
  return (
    <div className="stack">
      <PageHeader title={say("Houses")} description={say("Every question a student answers helps their whole house, all through the school year.")} />
      <HouseStandingsCard />
    </div>
  );
}
