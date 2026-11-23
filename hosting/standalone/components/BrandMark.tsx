export default function BrandMark() {
  // The approved artwork includes the towers and Arabic lettering as paths.
  // Keep it as one image so every surface preserves the same proportions.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="reference-brand" src="/brand/bunyan-logo-v4.svg" alt="بُنيان" width={910} height={650} decoding="async" />;
}
