import { ToyFilter } from "@/components/ui/Toys";
import { Bricolage_Grotesque } from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/ui/SiteChrome";
import { SeasonalDecor } from "@/components/theme/SeasonalDecor";
import "../public-site.css";

// The public site's display face, self-hosted by next/font; the body stays Plus Jakarta Sans (app/layout.tsx).
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  display: "swap",
  variable: "--font-display",
});

/** The public site (home, features, for schools): header, the page, footer, under the .ps style scope. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={"ps " + display.variable}>
      <ToyFilter />
      <SeasonalDecor />
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
