import Icon from './Icon';

export default function SearchField({ value, onChange, placeholder = 'Search', className = '', label, ...rest }) {
  return (
    <div className={`relative ${className}`}>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label || placeholder}
        className="input pl-9"
        {...rest}
      />
    </div>
  );
}
