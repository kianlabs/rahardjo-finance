// Resets the LOCAL Supabase database to the migrations only (no data). Tests expect a fresh database.
import { execFileSync } from 'node:child_process'

execFileSync('npx', ['-y', 'supabase@3.2.0', 'db', 'reset', '--local'], { stdio: 'inherit' })
console.log('Database lokal direset. Jalankan `npm run test:e2e`.')
