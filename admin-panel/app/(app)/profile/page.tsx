import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { AppPageHeader } from '@/components/app-page-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function ProfilePage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  // Fetch fresh user data from DB to ensure we have the username and (potentially missing) email
  let dbUser = null
  try {
    const res = await db.query('SELECT * FROM users WHERE id = $1', [session.user.id])
    dbUser = res.rows[0]
  } catch (err) {
    console.error(err)
  }

  const role = dbUser?.role ?? session.user.role ?? 'readonly'
  const name = dbUser?.name ?? session.user.name ?? '—'
  const username = dbUser?.username ?? (session.user as any).username ?? '—'
  const email = dbUser?.email ?? session.user.email ?? '—'

  return (
    <div className="space-y-8 pb-12">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
        Dashboard
      </Link>

      <AppPageHeader
        eyebrow="Account"
        title="Profile"
        description="Your session for this Athenix deployment. Read-only view of your current database account details."
      />

      <div className="mx-auto max-w-xl">
        <Card>
          <CardHeader className="rounded-t-2xl border-b border-zinc-100 bg-zinc-50/80 pb-5">
            <CardTitle className="text-lg text-zinc-900">Signed-in user</CardTitle>
            <CardDescription className="text-sm text-zinc-500">Overview of your current session identity.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-6 text-sm text-zinc-800">
            <div>
              <p className={labelMuted}>Name</p>
              <p className="mt-1 font-medium text-zinc-900">{name}</p>
            </div>
            <div>
              <p className={labelMuted}>Username</p>
              <p className="mt-1 font-medium text-zinc-900">{username}</p>
            </div>
            <div>
              <p className={labelMuted}>Email</p>
              <p className="mt-1 font-medium text-zinc-900">{email}</p>
            </div>
            <div>
              <p className={labelMuted}>Role</p>
              <p className="mt-1 font-medium text-zinc-900 capitalize">{role}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

const labelMuted = 'text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500'
