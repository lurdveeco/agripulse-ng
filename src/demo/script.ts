/**
 * F6: the 60-second Judge Demo script.
 * Each step drives the REAL app the way a person would: it clicks real buttons
 * (found by their data-demo attributes) and scrolls to the real cards.
 * Nothing here fakes a result; the numbers on screen come from the agent run.
 */

export interface DemoCtx {
  /** Click a real control. Returns false if it is not on screen. */
  click: (selector: string) => boolean
  /** Is this control currently checked / pressed? */
  isOn: (selector: string) => boolean
  /** Scroll a card into view and outline it in gold. */
  spot: (selector: string) => void
  /** Wait, respecting Pause. Resolves early (with no effect) if the step is skipped. */
  wait: (ms: number) => Promise<void>
  /** Wait until a selector is on screen (or the timeout passes). */
  waitFor: (selector: string, timeoutMs?: number) => Promise<boolean>
  /** True once the user skipped or closed this step. */
  cancelled: () => boolean
}

export interface DemoStep {
  id: string
  caption: string
  detail: string
  /** How long the step stays on screen. */
  ms: number
  /** Optional: don't move on until this selector exists (up to maxMs). */
  until?: string
  maxMs?: number
  run: (ctx: DemoCtx) => Promise<void>
}

const SECTION = (headingId: string) => `section:has(#${headingId})`

export const DEMO_STEPS: DemoStep[] = [
  {
    id: 'sample',
    caption: 'A Kwara farmer snaps a sick maize leaf',
    detail: 'Sample photo: Fall Armyworm damage, Ilorin West, 1 acre. Rain is forced on for this demo.',
    ms: 4000,
    async run(c) {
      c.spot(SECTION('farmer-input-h'))
      await c.wait(600)
      c.click('[data-demo="sample-maize-faw"]')
      await c.wait(900)
      if (!c.isOn('[data-demo="force-rain"]')) c.click('[data-demo="force-rain"]')
    },
  },
  {
    id: 'agent',
    caption: 'The agent plans and calls 8 tools on its own',
    detail: 'Each step shows its thought, the real tool call, what came back, and how long it took.',
    ms: 8000,
    until: '#kpi',
    maxMs: 20000,
    async run(c) {
      // The desktop button sits in the form; on phones the sticky bottom bar has it. click() picks the visible one.
      c.click('[data-demo="run"]')
      await c.wait(300)
      c.spot('#agent-brain')
    },
  },
  {
    id: 'lesions',
    caption: 'It shows where it sees the damage',
    detail: 'The boxes are drawn on the photo from the diagnosis, with the share of the leaf affected.',
    ms: 5000,
    async run(c) {
      if (await c.waitFor('#dx-h')) c.spot(SECTION('dx-h'))
    },
  },
  {
    id: 'rain',
    caption: 'Rain is coming, so it re-plans',
    detail: 'Rain of 40% or more within 3 hours makes spraying unsafe. It picks the next safe 2-hour window.',
    ms: 6000,
    async run(c) {
      c.spot('[data-step="find_spray_window_replan"]')
      await c.wait(2600)
      c.spot(SECTION('spray-h'))
    },
  },
  {
    id: 'saved',
    caption: 'Waiting for the safe window saves money',
    detail: 'Naira saved, extra market profit and crop value protected, all computed from this run.',
    ms: 5000,
    async run(c) {
      c.spot('#kpi')
    },
  },
  {
    id: 'label',
    caption: 'An expired chemical is caught before it is used',
    detail: 'The label is read and checked against the recommended active ingredient and today’s date.',
    ms: 6000,
    async run(c) {
      c.spot(SECTION('label-h'))
      await c.wait(900)
      c.click('[data-demo="label-expired"]')
    },
  },
  {
    id: 'market',
    caption: 'It finds the best market to sell in',
    detail: 'Farmgate versus four hubs, minus transport per bag, for 20 bags.',
    ms: 5000,
    async run(c) {
      c.spot(SECTION('market-h'))
    },
  },
  {
    id: 'yoruba',
    caption: 'The plan in Yorùbá, read aloud',
    detail: 'Also in English, Pidgin, Hausa and Igbo. If the phone has no Yorùbá voice, it says so and shows the text.',
    ms: 7000,
    async run(c) {
      c.spot(SECTION('plan-h'))
      await c.wait(700)
      c.click('[data-demo="plan-tab-yo"]')
      await c.wait(900)
      c.click('[data-demo="read-aloud"]')
    },
  },
  {
    id: 'academy',
    caption: 'A short lesson and quiz build the farmer’s skills',
    detail: 'Three lesson cards, three questions. Passing earns the Certified Crop Scout · Level 1 badge.',
    ms: 8000,
    async run(c) {
      c.spot(SECTION('academy-h'))
      await c.wait(900)
      c.click('[data-demo="lesson-next"]')
      await c.wait(1100)
      c.click('[data-demo="lesson-next"]')
      await c.wait(1100)
      for (let i = 0; i < 3; i++) {
        c.click(`input[name="quiz-${i}"][data-demo="quiz-right"]`)
        await c.wait(450)
      }
      c.click('[data-demo="quiz-check"]')
    },
  },
  {
    id: 'radar',
    caption: 'The outbreak shows on the radar and the officer view live',
    detail: 'A report from another phone lands on the radar, and saved reports are grouped by LGA for the extension officer.',
    ms: 6000,
    async run(c) {
      c.spot(SECTION('radar-h'))
      await c.wait(900)
      c.click('[data-demo="simulate"]')
      await c.wait(2200)
      c.spot('[data-demo="receipt"]')
    },
  },
]

export const demoTotalMs = (steps: DemoStep[] = DEMO_STEPS) => steps.reduce((s, x) => s + x.ms, 0)
