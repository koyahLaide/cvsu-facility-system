import { BrandLogo } from './brand-logo'

// Single source for the CvSU mark. Drop the official seal at
// `public/cvsu-logo.png` (transparent PNG, roughly square) and every usage
// updates automatically; until then it falls back to the placeholder
// `public/logo.svg`.
interface LogoProps {
  size?: number
  className?: string
}

export function Logo({ size = 32, className }: LogoProps) {
  return (
    <BrandLogo
      sources={['/cvsu-logo.png', '/logo.svg']}
      alt="CvSU Facility Services"
      fallbackLabel="Cv"
      size={size}
      className={className}
    />
  )
}
