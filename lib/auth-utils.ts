import { User } from '@supabase/supabase-js'

export const SUPERADMIN_EMAILS = [
    'admin@goetengrs.com',
    'admin@sungaipenuh.com'
]

export const SUPERADMIN_KEPEGAWAIAN_EMAILS = [
    'pegawai@goetengrs.com',
    'pegawai@sungaipenuh.com'
]

export function isSuperAdmin(user: User | null): boolean {
    if (!user) return false

    const appRole = user.app_metadata?.role
    const userRole = user.user_metadata?.role
    const email = user.email

    return (
        appRole === 'superadmin' ||
        userRole === 'superadmin' ||
        (!!email && SUPERADMIN_EMAILS.includes(email))
    )
}

export function isSuperAdminKepegawaian(user: User | null): boolean {
    if (!user) return false

    const appRole = user.app_metadata?.role
    const userRole = user.user_metadata?.role
    const email = user.email

    return (
        appRole === 'superadmin_kepegawaian' ||
        userRole === 'superadmin_kepegawaian' ||
        (!!email && SUPERADMIN_KEPEGAWAIAN_EMAILS.includes(email))
    )
}

/**
 * Superadmin or Superadmin Kepegawaian (full privileges on /dashboard and /pegawai)
 */
export function isPegawaiAdmin(user: User | null): boolean {
    return isSuperAdmin(user) || isSuperAdminKepegawaian(user)
}

export function isUnitManager(user: User | null): boolean {
    if (!user) return false

    const appRole = user.app_metadata?.role
    const userRole = user.user_metadata?.role

    return appRole === 'unit_manager' || userRole === 'unit_manager'
}
