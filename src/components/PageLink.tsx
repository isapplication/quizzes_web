"use client";

import { siteName } from "@/lib/aiStudio";
import { useSay } from "@/lib/say";

/**
 * A link to the web page a quiz was drafted from, in a new tab. The address came from a teacher and the page is anyone's,
 * so it is a link only when it is https, and the site isn't told where the visitor came from.
 */
export function PageLink({ address, children }: { address: string; children?: React.ReactNode }) {
  const say = useSay();
  const site = siteName(address);
  if (!site) return <>{children ?? address}</>;
  return (
    <a href={address} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: "anywhere" }}>
      <bdi>{children ?? site}</bdi><span className="sr-only"> {say("(opens in a new tab)")}</span>
    </a>
  );
}
