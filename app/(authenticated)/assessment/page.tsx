import { Suspense } from 'react'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import AssessmentPageContent from '@/components/assessment/AssessmentPageContent'
import { getAuthenticatedUser } from '@/lib/supabase/auth-helper'
import { getOrSetCache } from '@/lib/utils/server-cache'

export const dynamic = 'force-dynamic'
export const revalidate = 0

async function getAvailablePeriods(supabase: any): Promise<string[]> {
  try {
    return await getOrSetCache('assessment:available_periods', 30_000, async () => {
      // Parallelize t_employee_periods and t_pool queries
      const [{ data: empPeriods }, { data: poolData }] = await Promise.all([
        supabase.from('t_employee_periods').select('period').order('period', { ascending: false }),
        supabase.from('t_pool').select('period').order('period', { ascending: false }),
      ])

      const periodsSet = new Set<string>()
      empPeriods?.forEach((item: any) => {
        if (item.period) periodsSet.add(item.period)
      })
      poolData?.forEach((item: any) => {
        if (item.period) periodsSet.add(item.period)
      })

      return Array.from(periodsSet).sort((a, b) => b.localeCompare(a))
    })
  } catch (error) {
    console.error('Exception in getAvailablePeriods:', error)
    return []
  }
}

export default async function AssessmentPage() {
  try {
    const supabase = await createClient()

    // Get user safely using rate-limit-resistant auth-helper
    const user = await getAuthenticatedUser(supabase)
    if (!user) {
      redirect('/login')
    }

    const authRole = user.app_metadata?.role || user.user_metadata?.role || (user as any).role
    let isSuperAdmin = authRole === 'superadmin' || authRole === 'admin' || user.email === 'admin@goetengrs.com' || user.email === 'admin@sungaipenuh.com'

    const [adminClient, fetchClient] = await Promise.all([
      createAdminClient(),
      isSuperAdmin ? createAdminClient() : Promise.resolve(supabase),
    ])

    // Parallelize periods, employee lookup, and active units lookup into a single roundtrip
    const [availablePeriods, empLookupResult, allActiveUnits] = await Promise.all([
      getAvailablePeriods(adminClient),
      getOrSetCache(`assessment_emp:${user.id}`, 60_000, async () => {
        try {
          const { data: byUserId } = await fetchClient
            .from('m_employees')
            .select('id, role, unit_id, full_name')
            .eq('user_id', user.id)
            .maybeSingle()

          if (byUserId) return byUserId

          if (user.email) {
            const { data: empByEmail } = await fetchClient
              .from('m_employees')
              .select('id, role, unit_id, full_name, user_id')
              .eq('email', user.email)
              .maybeSingle()

            if (empByEmail) {
              if (!empByEmail.user_id) {
                await adminClient.from('m_employees').update({ user_id: user.id }).eq('id', empByEmail.id)
              }
              return empByEmail
            }
          }
        } catch (err) {
          console.error('Error fetching employee record for assessment page:', err)
        }
        return null
      }),
      getOrSetCache('assessment:active_units', 5 * 60_000, async () => {
        try {
          const { data: unitsData } = await adminClient
            .from('m_units')
            .select('id, name, code')
            .eq('is_active', true)
            .order('name')
          return (unitsData || []).filter(
            (u: any) => u.code?.toUpperCase() !== 'ADMIN' && u.name?.toUpperCase() !== 'SUPERADMIN'
          )
        } catch (e) {
          console.error('Error fetching initial units on server:', e)
          return []
        }
      }),
    ])

    let currentEmployee: any = empLookupResult ? { ...empLookupResult } : null

    if (!currentEmployee) {
      if (isSuperAdmin || authRole === 'admin') {
        currentEmployee = {
          id: user.id,
          full_name: user.user_metadata?.full_name || 'Super Administrator',
          role: 'superadmin',
          unit_id: '0'
        }
      } else {
        currentEmployee = {
          id: user.id,
          full_name: user.email || 'Pengguna',
          role: 'unit_manager',
          unit_id: 'all'
        }
      }
    }

    // Use database role if defined, otherwise fallback to Auth metadata for superadmin detection
    if (currentEmployee.role === 'superadmin' || currentEmployee.role === 'admin') {
      isSuperAdmin = true
    }
    if (isSuperAdmin) {
      currentEmployee.role = 'superadmin'
    }

    // Filter units in-memory based on role (0ms)
    const initialAvailableUnits: { id: string; name: string }[] = (
      currentEmployee.role === 'unit_manager' && currentEmployee.unit_id && currentEmployee.unit_id !== 'all'
        ? allActiveUnits.filter((u: any) => u.id === currentEmployee.unit_id)
        : allActiveUnits
    ).map(({ id, name }: any) => ({ id, name }))

    return (
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Penilaian KPI</h1>
          <p className="text-gray-600">
            Kelola penilaian kinerja pegawai berdasarkan indikator KPI yang telah dikonfigurasi
          </p>
        </div>

        <Suspense fallback={
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        }>
          <AssessmentPageContent
            currentEmployee={currentEmployee}
            availablePeriods={availablePeriods}
            initialAvailableUnits={initialAvailableUnits}
          />
        </Suspense>
      </div>
    )
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error
    }
    console.error('Assessment page error:', error)
    redirect('/dashboard')
  }
}
