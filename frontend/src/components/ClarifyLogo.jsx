export default function ClarifyLogo({
  size = 34,
  theme = 'dark',
  showWordmark = true,
  className = '',
}) {
  // theme="dark" means on a dark background (like the floating dark pill navbar & bold footer)
  // theme="light" means on a light background
  const badgeBg = theme === 'dark' ? '#1c2b23' : '#151d19';
  const ringStroke = theme === 'dark' ? 'rgba(145, 255, 169, 0.25)' : 'rgba(107, 144, 128, 0.3)';
  const wordColor = theme === 'dark' ? '#f6fff8' : '#151d19';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${className}`}
      style={{ fontFamily: 'var(--font-display)' }}
    >
      <span
        className="inline-flex items-center justify-center shrink-0 rounded-full"
        style={{
          width: size,
          height: size,
          background: badgeBg,
          border: `1px solid ${ringStroke}`,
          boxShadow: 'inset 0 1px 0 rgba(246, 255, 248, 0.12)',
        }}
        aria-hidden="true"
      >
        <svg
          width={Math.round(size * 0.68)}
          height={Math.round(size * 0.68)}
          viewBox="0 0 28 28"
          fill="none"
        >
          <path
            d="M3.5 9.2C7.2 6.2 10.6 12.2 14.2 9.2C17.8 6.2 21.1 12.2 24.5 9.2"
            stroke="#2dff5a"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M3.5 14.2C7.2 11.2 10.6 17.2 14.2 14.2C17.8 11.2 21.1 17.2 24.5 14.2"
            stroke="#91ffa9"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M3.5 19.2C7.2 16.2 10.6 22.2 14.2 19.2C17.8 16.2 21.1 22.2 24.5 19.2"
            stroke="#cce3de"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {showWordmark && (
        <span
          style={{
            color: wordColor,
            fontWeight: 800,
            fontSize: size >= 38 ? '1.35rem' : '1.12rem',
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}
        >
          clarify
        </span>
      )}
    </span>
  );
}
