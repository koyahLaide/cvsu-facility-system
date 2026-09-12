// Single source for the CvSU mark. `/public/logo.svg` is a placeholder —
// once the official seal is available, replace that file (same path/aspect
// ratio) and every usage below updates automatically, no code changes needed.
interface LogoProps {
  size?: number
  className?: string
}

export function Logo({ size = 32, className }: LogoProps) {
  return (
    <img
      src="/logo.svg"
      alt="CvSU Facility Services"
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size }}
    />
  )
}
