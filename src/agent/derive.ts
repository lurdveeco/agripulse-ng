/** Derive card inputs from a run result. */
import type { RunResult } from './runAgent'
import { formatFarm } from '../lib/dose'
import type { PlanCure, PlanInput } from '../lib/plan'
import type { CureCalc } from './runAgent'
import type { CureSpec } from '../data/samples'

function planCure(c: CureCalc | null, spec?: CureSpec): PlanCure | null {
  if (!c || c.dose.packs === 0) return null
  return {
    active: c.treatment.active_ingredient,
    packs: c.dose.packs,
    packUnit: c.treatment.unit,
    costMin: c.dose.costMin,
    costMax: c.dose.costMax,
    dose: c.doseLabel,
    knapsacks: c.dose.knapsacks,
    phiDays: spec?.phiDays ?? null,
  }
}

export function toPlanInput(r: RunResult): PlanInput {
  return {
    disease: r.diagnosis.disease,
    crop: r.sample?.crop ?? r.input.crop,
    severity: r.diagnosis.severity,
    lowConfidence: r.lowConfidence,
    healthy: r.healthy,
    confirm: Boolean(r.diagnosis.alternatives?.length),
    isVirus: r.cures.isVirus,
    chemical: planCure(r.cures.chemical, r.sample?.cures.chemical),
    organic: planCure(r.cures.organic, r.sample?.cures.organic),
    farm: formatFarm(r.input.farmSize, r.input.unit),
    windowLabel: r.windowLabel,
    safeNow: r.plan.safeNow,
    windowEnd: r.window?.end.slice(11, 16),
  }
}
