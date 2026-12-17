import { redirect } from 'next/navigation'
import Sidebar from '@/components/navigation/Sidebar'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Footer } from '@/components/layout/Footer'
import { getCachedUser } from '@/lib/supabase/auth-helper'
import SessionActivityManager from '@/components/auth/SessionActivityManager'

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Verify session safely using request-level cache & local JWT decoding to prevent AuthApiError 429
  const user = await getCachedUser()

  if (!user) {
    redirect('/login')
  }

  const rawRole = (user.app_metadata?.role || user.user_metadata?.role || (user as any).role || '').toString().toLowerCase()
  const initialRole =
    rawRole === 'superadmin' || rawRole === 'admin' || user.email === 'admin@goetengrs.com' || user.email === 'admin@sungaipenuh.com'
      ? 'superadmin'
      : rawRole === 'superadmin_kepegawaian' || user.email === 'pegawai@goetengrs.com' || user.email === 'pegawai@sungaipenuh.com'
        ? 'superadmin_kepegawaian'
        : rawRole === 'unit_manager'
          ? 'unit_manager'
          : 'employee'

  const initialUser = {
    id: user.id,
    email: user.email || '',
    role: initialRole as 'superadmin' | 'superadmin_kepegawaian' | 'unit_manager' | 'employee',
    full_name: user.user_metadata?.full_name || (initialRole === 'superadmin_kepegawaian' ? 'Superadmin Kepegawaian' : initialRole === 'superadmin' ? 'Superadmin' : undefined),
    unit_id: user.user_metadata?.unit_id || user.app_metadata?.unit_id,
  }

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <SessionActivityManager />
      <Sidebar initialUser={initialUser} />
      {/* pt-14 on mobile gives space below the fixed hamburger button */}
      <main className="flex-1 overflow-y-auto flex flex-col pt-14 lg:pt-0 transition-all duration-300 main-content">
        <div className="flex-1 w-full overflow-x-hidden">
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </div>
        <Footer />
      </main>
    </div>
  )
}
