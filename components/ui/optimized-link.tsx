'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { forwardRef, useCallback } from 'react'
import { cn } from '@/lib/utils'

interface OptimizedLinkProps extends React.ComponentProps<typeof Link> {
  className?: string
  children: React.ReactNode
  prefetch?: boolean
}

// Track already-prefetched routes per session to avoid redundant prefetch calls
const prefetchedRoutes = new Set<string>()

/**
 * OptimizedLink component - Next.js Link wrapper with Hover/Focus-Intent Prefetching.
 * Defaults to prefetch={false} on mount (preventing background egress storms across all
 * sidebar routes), while eagerly prefetching the target route as soon as the user hovers
 * or focuses the link — making menu transitions near-instant.
 */
const OptimizedLink = forwardRef<HTMLAnchorElement, OptimizedLinkProps>(
  ({ className, children, prefetch = false, href, onMouseEnter, onFocus, ...props }, ref) => {
    const router = useRouter()

    const triggerPrefetch = useCallback(() => {
      const target = typeof href === 'string' ? href : href?.pathname
      if (!target || prefetchedRoutes.has(target)) return
      prefetchedRoutes.add(target)
      try {
        router.prefetch(target)
      } catch {
        // ignore prefetch errors
      }
    }, [href, router])

    const handleMouseEnter = useCallback(
      (e: React.MouseEvent<HTMLAnchorElement>) => {
        triggerPrefetch()
        onMouseEnter?.(e)
      },
      [triggerPrefetch, onMouseEnter]
    )

    const handleFocus = useCallback(
      (e: React.FocusEvent<HTMLAnchorElement>) => {
        triggerPrefetch()
        onFocus?.(e)
      },
      [triggerPrefetch, onFocus]
    )

    return (
      <Link
        ref={ref}
        href={href}
        prefetch={prefetch}
        onMouseEnter={handleMouseEnter}
        onFocus={handleFocus}
        className={cn(className)}
        {...props}
      >
        {children}
      </Link>
    )
  }
)

OptimizedLink.displayName = 'OptimizedLink'

export { OptimizedLink }
