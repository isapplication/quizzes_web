import type { ConsentCategory } from "./consentGames";
import type { Key } from "./i18n";

/** A student's own yes for each kind of consent game (consent-gated-games-plan.md C1.2), as GET /api/v1/me/game-consent answers. */
export type ChoiceState = "YES" | "CAN_SAY_YES" | "NEEDS_PARENT" | "ASK_STAFF";

export interface Choice {
  category: ConsentCategory;
  state: ChoiceState;
}

export const CHOICES_URL = "/api/v1/me/game-consent";

/** Each kind's name and what it is, in a student's words. */
export const CHOICE_WORDS: Record<ConsentCategory, { name: Key; about: Key }> = {
  COMBAT: { name: "choiceCombat", about: "choiceCombatAbout" },
  TAKE: { name: "choiceTake", about: "choiceTakeAbout" },
  DEDUCTION: { name: "choiceDeduction", about: "choiceDeductionAbout" },
  RANDOM_REWARD: { name: "choiceReward", about: "choiceRewardAbout" },
  PROFILE: { name: "choiceProfile", about: "choiceProfileAbout" },
};

export const STATE_WORDS: Record<ChoiceState, Key> = {
  YES: "choiceIsYes",
  CAN_SAY_YES: "choiceIsNo",
  NEEDS_PARENT: "choiceParent",
  ASK_STAFF: "choiceStaff",
};
