import { useEffect, type Dispatch, type SetStateAction } from 'react'
import { fetchActiveItems, fetchShifts } from '@/lib/data/shiftReports'
import type { ActiveItemWithUnit, ShiftRow } from '@/lib/shift/calc'
export function useShiftMeta(
  setShifts: Dispatch<SetStateAction<ShiftRow[]>>,
  setSelectedShiftId: Dispatch<SetStateAction<string>>,
  setActiveItems: Dispatch<SetStateAction<ActiveItemWithUnit[]>>,
) {
  useEffect(() => {
    let active = true
    async function loadMeta() {
      const [shiftsRes, itemsRes] = await Promise.all([fetchShifts(), fetchActiveItems()])
      if (!active) return
      if (shiftsRes.data?.length) {
        setShifts(shiftsRes.data)
        setSelectedShiftId((prev) => prev || shiftsRes.data![0].id)
      }
      if (itemsRes.data) setActiveItems(itemsRes.data)
    }
    void loadMeta()
    return () => { active = false }
  }, [setShifts, setSelectedShiftId, setActiveItems])
}
