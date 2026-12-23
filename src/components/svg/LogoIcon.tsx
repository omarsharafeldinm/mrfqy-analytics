import type { ImgHTMLAttributes } from 'react';

/** Mrfqy Analytics app icon (square), for places that show the name beside it. */
const LogoIcon = ({
  size = 24,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { size?: number }) => (
  <img
    src="/brand/mrfqy-analytics-icon.svg"
    alt=""
    aria-hidden
    width={size}
    height={size}
    {...props}
    style={{ width: size, height: size, ...props.style }}
  />
);

export default LogoIcon;
