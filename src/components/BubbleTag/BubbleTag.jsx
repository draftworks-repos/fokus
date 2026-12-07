import './BubbleTag.css';

export default function BubbleTag({
  as: Tag = 'span',
  variant = 'ink',
  color,
  bg,
  rotate = -2,
  className = '',
  children,
  style,
  ...rest
}) {
  const mergedStyle = {
    '--bubble-rotate': `${rotate}deg`,
    ...(bg ? { backgroundColor: bg } : {}),
    ...(color ? { color } : {}),
    ...style,
  };

  return (
    <Tag
      className={`bubble-tag bubble-tag--${variant} ${className}`}
      style={mergedStyle}
      {...rest}
    >
      <span className="bubble-tag__content">{children}</span>
      <svg
        className="bubble-tag__tail"
        viewBox="0 0 18 14"
        width="14"
        height="11"
        style={bg ? { color: bg } : undefined}
        aria-hidden="true"
      >
        <path d="M4 0 L17 0 C11 5 6 10 0 14 C2 8 3 4 4 0 Z" fill="currentColor" />
      </svg>
    </Tag>
  );
}
