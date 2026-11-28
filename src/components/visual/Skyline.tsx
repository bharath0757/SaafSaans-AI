type Props = { className?: string };

/** Soft city skyline silhouette used behind the hero. Decorative only. */
export function Skyline({ className = "" }: Props) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 800 120"
      preserveAspectRatio="none"
      className={`decorative ${className}`}
    >
      <path
        fill="currentColor"
        d="M0 120V70h40V50h30v20h30V30h26v40h34V55h40V20l10-12 10 12v50h30V60h40V40h34v30h30V50h40v70zM520 120V64h34V44h30v26h40V34h24v36h36V58h44V120z"
      />
    </svg>
  );
}
