'use client'

import type { ReactNode } from 'react'
import { ThemeToggle } from '@/components/theme-toggle'
import { BrandLogo } from '@/components/layout/brand-logo'

/**
 * Backdrop, brand lockup and footer shared by every signed-out screen
 * (login/register, forgot password, reset password), so they stay identical.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-green-950">
      {/* Campus background — drop a photo at public/campus-bg.jpg; the gradient shows until then */}
      <div
        aria-hidden
        className="absolute inset-0 scale-105 bg-cover bg-center blur-sm"
        style={{
          backgroundImage:
            "url('/campus-bg.jpg'), linear-gradient(135deg, #14532d 0%, #166534 45%, #15803d 100%)",
        }}
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/40 via-green-950/40 to-black/70" />

      {/* Always white: it sits over the dark photo in both themes */}
      <div className="absolute top-4 right-4 z-10 [&_button]:text-white [&_button:hover]:bg-white/15 [&_button:hover]:text-white">
        <ThemeToggle />
      </div>

      <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 px-4 pt-10 pb-16">
        {/* Brand header: CvSU seal + GSO logo */}
        <div className="flex flex-col items-center gap-4 text-center text-white animate-in fade-in slide-in-from-top-2 duration-500">
          {/* Equal-width halves so the divider sits on the exact centre of the
              lockup, lining up with the dot in the line of text below */}
          <div className="flex items-center gap-5">
            <div className="flex w-24 justify-center">
              <BrandLogo
                sources={['/cvsu-logo.png', '/logo.svg']}
                alt="Cavite State University seal"
                fallbackLabel="CvSU"
                size={96}
                className="drop-shadow-lg"
              />
            </div>
            <span aria-hidden className="my-auto h-14 w-px shrink-0 bg-white/40" />
            <div className="flex w-24 justify-center">
              <BrandLogo
                sources={['/GSO_logo.png']}
                alt="General Services Office logo"
                fallbackLabel="GSO"
                size={80}
                className="drop-shadow-lg"
              />
            </div>
          </div>
          <p className="text-balance text-[10px] font-medium uppercase tracking-[0.14em] text-green-200 sm:text-[11px] sm:tracking-[0.2em]">
            Cavite State University · General Services Office
          </p>
        </div>

        {children}
      </div>

      <footer className="absolute inset-x-0 bottom-0 bg-black/60 px-4 py-1.5 text-center text-xs text-white">
        © 2026 Cavite State University
      </footer>
    </div>
  )
}
