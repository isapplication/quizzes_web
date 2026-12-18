import { redirect } from "next/navigation";

/** The Combat games' switch lives with every consent game's switch now. */
export default function CombatGamesPage() {
  redirect("/admin/consent-games");
}
