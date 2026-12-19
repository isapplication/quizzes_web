import type { SeasonalTheme } from "./types";

/** No seasonal theme: today's look, unchanged. The platform console's default. */
export const product: SeasonalTheme = {
  id: "product",
  label: "Product (no seasonal theme)",
  vars: {},
  decoration: "none",
};
