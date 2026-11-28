import { supabase } from '@/lib/supabase'
import { fetchAuditTrail, type AuditTrailResult, type FetchAuditTrailOptions } from './auditLog'

export const listAuditTrail = (options?: FetchAuditTrailOptions): Promise<AuditTrailResult> =>
  fetchAuditTrail(supabase, options)
