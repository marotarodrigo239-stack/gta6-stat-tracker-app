'use client'

import { useEffect, useRef, createElement } from 'react'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Reveal — fades/slides children in when they enter the viewport.
 * direction: 'up' | 'down' | 'left' | 'right' | 'zoom' | 'none'
 * delay: ms before the transition starts (use to stagger grids)
 * once: false to replay the animation every time it re-enters the viewport
 */
export function Reveal({ as = 'div', direction = 'up', delay = 0, once = true, className = '', children, ...props }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) {
      el.classList.add('is-visible')
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('is-visible')
          if (once) io.disconnect()
        } else if (!once) {
          el.classList.remove('is-visible')
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [once])

  return createElement(
    as,
    {
      ref,
      className: `reveal reveal-${direction} ${className}`.trim(),
      style: delay ? { transitionDelay: `${delay}ms` } : undefined,
      ...props,
    },
    children
  )
}

/**
 * ScrollProgress — thin gradient bar at the top of the page tracking scroll.
 * Uses native CSS scroll-driven animation when supported, JS fallback otherwise.
 */
export function ScrollProgress() {
  const ref = useRef(null)

  useEffect(() => {
    if (typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()')) return
    const el = ref.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        el.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  return <div ref={ref} className="scroll-progress" aria-hidden="true" />
}

/**
 * Parallax — shifts children vertically as the page scrolls.
 * speed: 0..1, fraction of the scroll delta applied (positive = lags behind).
 */
export function Parallax({ speed = 0.25, className = '', children }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect()
        const offset = (rect.top + rect.height / 2 - window.innerHeight / 2) * -speed
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [speed])

  return (
    <div ref={ref} className={`will-change-transform ${className}`.trim()}>
      {children}
    </div>
  )
}
