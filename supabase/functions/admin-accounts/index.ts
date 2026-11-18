import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.0'

import { ActionError, INTERNAL, runAction } from './actions.ts'
import { INVALID_REQUEST, parseRequest, type RuleError } from './rules.ts'

// Minimal typing for the Deno globals this file uses, so the repo's ESLint/TS setup
// does not need Deno type definitions.
declare const Deno: {
  serve(handler: (request: Request) => Response | Promise<Response>): unknown
  env: { get(name: string): string | undefined }
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const UNAUTHENTICATED: RuleError = {
  status: 401,
  code: 'unauthenticated',
  message: 'Sesi tidak valid. Silakan masuk kembali.',
}
const FORBIDDEN: RuleError = {
  status: 403,
  code: 'forbidden',
  message: 'Hanya ADMIN aktif yang dapat mengelola akun.',
}
const METHOD_NOT_ALLOWED: RuleError = {
  status: 405,
  code: 'method_not_allowed',
  message: 'Metode tidak diizinkan.',
}

function json(status: number, body: unknown, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', ...extraHeaders },
  })
}

function errorResponse(error: RuleError, extraHeaders?: Record<string, string>): Response {
  return json(error.status, { error: { code: error.code, message: error.message } }, extraHeaders)
}

function readEnv() {
  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceRoleKey) return null
  return { url, anonKey, serviceRoleKey }
}

function bearerToken(request: Request): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get('Authorization') ?? '')
  return match ? match[1] : null
}

async function isActiveAdmin(caller: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await caller.from('profiles').select('role, is_active').eq('id', userId).maybeSingle()
  if (error) throw new ActionError(INTERNAL)
  const row: unknown = data
  if (typeof row !== 'object' || row === null) return false
  const { role, is_active } = row as { role?: unknown; is_active?: unknown }
  return role === 'ADMIN' && is_active === true
}

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  if (request.method !== 'POST') return errorResponse(METHOD_NOT_ALLOWED, { Allow: 'POST, OPTIONS' })

  const env = readEnv()
  if (!env) return errorResponse(INTERNAL)
  const token = bearerToken(request)
  if (!token) return errorResponse(UNAUTHENTICATED)

  const caller = createClient(env.url, env.anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: userData, error: userError } = await caller.auth.getUser(token)
  if (userError || !userData.user) return errorResponse(UNAUTHENTICATED)
  if (!(await isActiveAdmin(caller, userData.user.id))) return errorResponse(FORBIDDEN)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse(INVALID_REQUEST)
  }
  const parsed = parseRequest(body)
  if (!parsed.ok) return errorResponse(parsed.error)

  const admin = createClient(env.url, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const data = await runAction(parsed.request, { admin, caller, callerId: userData.user.id })
  return json(200, { data })
}

Deno.serve(async (request) => {
  try {
    return await handle(request)
  } catch (error) {
    if (error instanceof ActionError) return errorResponse(error.ruleError)
    // Only the error class name is logged: never bodies, PINs, tokens or upstream messages.
    console.error('admin-accounts: unexpected error', error instanceof Error ? error.name : 'unknown')
    return errorResponse(INTERNAL)
  }
})
