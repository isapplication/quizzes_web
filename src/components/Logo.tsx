import { BRAND } from "@/lib/brand";

/**
 * The mark: International Schooling's location-pin clock (internationalschooling.org), in the brand blue.
 * The same drawing is the site icon (app/icon.svg). It is an interim mark while the brand is undecided.
 */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 88" width={size * (64 / 88)} height={size} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M32 2C16.536 2 4 14.536 4 30c0 20.5 28 56 28 56s28-35.5 28-56C60 14.536 47.464 2 32 2Z"
        fill="var(--pc)"
      />
      <circle cx="32" cy="29" r="18" fill="var(--card)" />
      <path d="M32 18v11l8 5" fill="none" stroke="var(--pc)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="19" cy="29" r="2.1" fill="var(--pc)" />
      <circle cx="45" cy="29" r="2.1" fill="var(--pc)" />
      <circle cx="32" cy="42" r="2.1" fill="var(--pc)" />
    </svg>
  );
}

/** Mark plus wordmark, both in the brand blue. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="logo" aria-label={BRAND.name}>
      <LogoMark size={size} />
      <span className="logo-word" aria-hidden="true" style={{ fontSize: size * 0.66 }}>
        {BRAND.name}
      </span>
    </span>
  );
}
