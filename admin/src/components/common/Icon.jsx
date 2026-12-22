// The one icon set in the admin panel (same as the owner portal): Material Symbols Outlined.
// 18px by default; the mobile tab bar uses 22.
export default function Icon({ name, size = 18, className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined shrink-0 ${className}`}
      style={size === 18 ? undefined : { fontSize: size }}
    >
      {name}
    </span>
  );
}
