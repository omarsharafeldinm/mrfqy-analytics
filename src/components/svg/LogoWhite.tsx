import type { ImgHTMLAttributes } from 'react';

/** Mrfqy Analytics wordmark for dark backgrounds. */
const LogoWhite = (props: ImgHTMLAttributes<HTMLImageElement>) => (
  <img
    src="/brand/mrfqy-analytics-dark.webp"
    alt="Mrfqy Analytics"
    height={32}
    width={140}
    {...props}
    style={{ height: 32, width: 'auto', maxWidth: '100%', objectFit: 'contain', ...props.style }}
  />
);

export default LogoWhite;