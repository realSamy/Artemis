'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { signOut } from 'next-auth/react'
import { Search, Bell, ChevronDown, LogOut, UserRound } from 'lucide-react'

type Props = {
  userName: string
  userEmail: string
  notificationDot?: boolean
}

export function DashboardTopBar({ userName, userEmail, notificationDot = true }: Props) {
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const hoverOpenTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearHoverTimer = () => {
    if (hoverOpenTimer.current) {
      clearTimeout(hoverOpenTimer.current)
      hoverOpenTimer.current = null
    }
  }

  const initials = userName
    .split(/\s+/)
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const today = new Date().toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  useEffect(() => {
    if (!menuOpen) return
    const onDocMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocMouseDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  useEffect(() => {
    return () => {
      if (hoverOpenTimer.current) clearTimeout(hoverOpenTimer.current)
    }
  }, [])

  return (
    <div className="flex flex-col gap-6 pb-8 lg:flex-row lg:items-center lg:justify-between">
      <div
        ref={menuRef}
        className="relative shrink-0 pb-1.5"
        onMouseEnter={() => {
          clearHoverTimer()
          hoverOpenTimer.current = setTimeout(() => setMenuOpen(true), 220)
        }}
        onMouseLeave={() => {
          clearHoverTimer()
          setMenuOpen(false)
        }}
      >
        <button
          type="button"
          className="group flex w-full max-w-full items-center gap-3 rounded-2xl px-1 py-1 text-left outline-none ring-offset-2 transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-zinc-900/20 sm:pr-2"
          onClick={() => {
            clearHoverTimer()
            setMenuOpen(o => !o)
          }}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
        >
          <span className="relative flex h-11 w-11 shrink-0 overflow-hidden rounded-full bg-zinc-900 text-sm font-semibold text-white ring-2 ring-white shadow-sm">
            {!avatarFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/api/profile/avatar"
                alt=""
                className="h-full w-full object-cover"
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center" aria-hidden>
                {initials}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1 text-left">
            <p className="flex items-center gap-1 text-base font-semibold tracking-tight text-zinc-900">
              <span className="truncate">{userName}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
                aria-hidden
              />
            </p>
            <p className="truncate text-sm text-zinc-500">{userEmail}</p>
          </div>
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Account"
            className="absolute left-0 top-full z-[200] min-w-[12rem] pt-1"
          >
            <div className="rounded-xl border border-zinc-200 bg-white py-1.5 shadow-lg shadow-zinc-900/10">
              <Link
                role="menuitem"
                href="/profile"
                className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
                onClick={() => setMenuOpen(false)}
              >
                <UserRound className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden />
                Edit profile
              </Link>
              <div className="my-1 h-px bg-zinc-100" />
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
                onClick={() => signOut({ callbackUrl: '/login' })}
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden />
                Log out
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-wrap items-center justify-start gap-3 lg:justify-end">
        <label className="relative hidden min-w-[200px] max-w-md flex-1 sm:block">
          <span className="sr-only">Search</span>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden
          />
          <input
            type="search"
            placeholder="Search campaigns, CVEs, hosts…"
            className="h-11 w-full rounded-full border border-zinc-200/90 bg-white pl-11 pr-4 text-sm text-zinc-900 shadow-sm outline-none transition-shadow placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-4 focus:ring-zinc-900/[0.04]"
            readOnly
            title="Search coming soon"
          />
        </label>

        <button
          type="button"
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200/90 bg-white shadow-sm transition-colors hover:bg-zinc-50"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5 text-zinc-600" />
          {notificationDot && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#bef264] ring-2 ring-white" />
          )}
        </button>

        <button
          type="button"
          className="flex h-11 items-center gap-2 rounded-full border border-zinc-200/90 bg-white px-4 text-sm font-medium text-zinc-700 shadow-sm transition-colors hover:bg-zinc-50"
        >
          {today}
          <ChevronDown className="h-4 w-4 text-zinc-400" aria-hidden />
        </button>
      </div>
    </div>
  )
}
