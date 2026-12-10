"use client";

import { HostScreen } from "@/components/live/HostScreen";
import { MeProvider } from "@/lib/me";

export default function HostPage() {
  return (
    <MeProvider>
      <HostScreen />
    </MeProvider>
  );
}
