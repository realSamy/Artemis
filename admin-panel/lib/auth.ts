import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'

export type UserRole = 'admin' | 'analyst' | 'readonly'

const DEMO_USERS = [
  { id: '1', email: process.env.ADMIN_EMAIL ?? 'admin@artemis.local', password: process.env.ADMIN_PASSWORD ?? 'admin', name: 'Admin', role: 'admin' as UserRole },
  { id: '2', email: 'analyst@artemis.local', password: 'analyst', name: 'Analyst', role: 'analyst' as UserRole },
  { id: '3', email: 'viewer@artemis.local', password: 'viewer', name: 'Viewer', role: 'readonly' as UserRole },
]

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const user = DEMO_USERS.find(
          u => u.email === credentials?.email && u.password === credentials?.password
        )
        if (!user) return null
        return { id: user.id, email: user.email, name: user.name, role: user.role }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as { role: UserRole }).role
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { role: UserRole }).role = token.role as UserRole
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
})
