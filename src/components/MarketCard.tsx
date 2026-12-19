import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Copy, FileText, MapPin, MessageCircle, Store, TrendingUp, X } from 'lucide-react'
import type { RunResult } from '../agent/runAgent'
import { CROP_ECONOMICS } from '../data/crops'
import { toAcres, formatFarm } from '../lib/dose'
import { formatNaira, formatNairaSigned, PRICE_LABEL } from '../lib/format'
import { buildInvoice, invoiceToText, whatsappLink, type Invoice } from '../lib/invoice'
import { bestMarket } from '../lib/market'

export function MarketCard({ r }: { r: RunResult }) {
  const [bags, setBags] = useState(r.money.bags)
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const crop = r.sample?.crop ?? r.input.crop
  const farmgate = CROP_ECONOMICS[crop].farmgatePerBag
  const hubs = useMemo(() => r.money.market.rows.map((row) => row.hub), [r])
  const market = useMemo(() => bestMarket(farmgate, hubs, bags), [farmgate, hubs, bags])
  const maxPrice = Math.max(farmgate, ...hubs.map((h) => h.pricePerBag))
  const placeName = r.place.hq ? `${r.place.hq}, ${r.place.name}` : r.place.name
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`agro dealer near ${placeName}, ${r.place.state}`).replace(/%20/g, '+')}`
  const inputHub = r.money.inputHub

  function openInvoice() {
    const now = new Date()
    const toCure = (c: RunResult['cures']['chemical']) =>
      c && c.dose.packs > 0
        ? { name: c.treatment.product, packs: c.dose.packs, packUnit: c.treatment.unit, priceMin: c.treatment.price_min, priceMax: c.treatment.price_max }
        : null
    setInvoice(
      buildInvoice({
        hub: `${inputHub.name}, ${inputHub.city}`,
        farm: `${formatFarm(r.input.farmSize, r.input.unit)} ${crop}, ${r.place.name}`,
        date: r.forecast.observedAt.slice(0, 10),
        suffix: now.getTime().toString(36).slice(-5),
        acres: toAcres(r.input.farmSize, r.input.unit),
        chemical: r.lowConfidence ? null : toCure(r.cures.chemical),
        organic: r.lowConfidence ? null : toCure(r.cures.organic),
      }),
    )
  }

  return (
    <section className="glass fade-up p-4 sm:p-5" aria-labelledby="market-h">
      <h2 id="market-h" className="mb-3 text-lg font-bold">Agro-dealer &amp; market</h2>

      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-emerald/20 bg-emerald/5 p-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-start gap-2">
          <Store className="mt-0.5 size-5 shrink-0 text-emerald" aria-hidden />
          <div className="min-w-0">
            <p className="text-xs text-ink-muted">Nearest agro-input hub</p>
            <p className="font-semibold">{inputHub.name}, {inputHub.city}</p>
          </div>
        </div>
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="tap inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald px-3 text-sm font-bold text-slate-botanical">
          <MapPin className="size-4" aria-hidden /> Find Nearest Agro-Shop on Google Maps
        </a>
      </div>

      <h3 className="mb-2 text-sm font-semibold">Price per 100 kg bag of {crop.toLowerCase()}, after transport</h3>
      <ul className="space-y-2">
        <Bar label="Farmgate (sell at home)" price={farmgate} net={farmgate} max={maxPrice} />
        {market.rows.map((row) => (
          <Bar
            key={row.hub.id}
            label={row.hub.name}
            price={row.hub.pricePerBag}
            net={row.netPerBag}
            transport={row.hub.transportPerBag}
            max={maxPrice}
            best={market.hub?.id === row.hub.id}
            gain={row.gainPerBag}
          />
        ))}
      </ul>

      <div className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-ink-muted">Bags to sell</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={10000}
            value={bags}
            onChange={(e) => setBags(Math.max(0, Math.min(10000, Math.floor(Number(e.target.value) || 0))))}
            className="tap w-28 rounded-xl border border-emerald/30 bg-transparent px-3 text-base naira"
          />
        </label>
        <div className="rounded-xl border border-gold/30 bg-gold/5 p-3">
          <p className="flex items-center gap-1 text-xs text-ink-muted">
            <TrendingUp className="size-4 text-gold" aria-hidden /> Best market to sell
          </p>
          {market.hub ? (
            <>
              <p className="font-semibold">{market.hub.name}</p>
              <p className="naira text-[clamp(1.5rem,7vw,2.25rem)] leading-tight font-bold whitespace-nowrap text-gold [text-shadow:0_0_24px_rgba(245,158,11,0.45)]">
                {formatNairaSigned(market.extraProfit)}
              </p>
              <p className="text-xs text-ink-muted">extra profit for {bags} bags vs farmgate ({formatNairaSigned(market.gainPerBag)} per bag)</p>
            </>
          ) : (
            <p className="font-semibold">Sell at the farmgate: no hub pays more after transport.</p>
          )}
        </div>
      </div>

      {!r.healthy && (
        <button type="button" onClick={openInvoice} className="tap glass mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          <FileText className="size-4 text-gold" aria-hidden /> Generate Order Invoice
        </button>
      )}
      <p className="mt-2 text-[11px] text-ink-muted">Sample prices and transport, {PRICE_LABEL}. Transport ≈ ₦2,000 + ₦8 per km per bag.</p>

      {invoice && <InvoiceModal inv={invoice} onClose={() => setInvoice(null)} />}
    </section>
  )
}

function Bar(p: { label: string; price: number; net: number; transport?: number; max: number; best?: boolean; gain?: number }) {
  const pct = (v: number) => `${Math.max(2, Math.min(100, (v / p.max) * 100))}%`
  return (
    <li className={`rounded-xl p-2 ${p.best ? 'outline-2 outline-gold' : ''}`}>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
        <span className="min-w-0 font-medium">{p.label}{p.best && <span className="ml-1 rounded-full bg-gold/15 px-2 text-xs text-gold">Best</span>}</span>
        <span className="naira whitespace-nowrap">
          {formatNaira(p.net)}
          {p.gain !== undefined && <span className={`ml-1 text-xs ${p.gain > 0 ? 'text-emerald' : 'text-critical'}`}>({formatNairaSigned(p.gain)})</span>}
        </span>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full bg-black/20 light:bg-black/10" aria-hidden>
        <div className="absolute inset-y-0 left-0 rounded-full bg-emerald/25" style={{ width: pct(p.price) }} />
        <div className={`absolute inset-y-0 left-0 rounded-full ${p.best ? 'bg-gold' : 'bg-emerald'}`} style={{ width: pct(p.net) }} />
      </div>
      {p.transport !== undefined && (
        <p className="mt-0.5 text-[11px] text-ink-muted naira">
          {formatNaira(p.price)} − transport {formatNaira(p.transport)}
        </p>
      )}
    </li>
  )
}

function InvoiceModal({ inv, onClose }: { inv: Invoice; onClose: () => void }) {
  const [copied, setCopied] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const text = invoiceToText(inv)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('Copied.')
    } catch {
      setCopied('Could not copy. Select the text manually.')
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inv-h"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-2xl border border-emerald/30 bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-emerald/20 p-4">
          <h2 id="inv-h" className="text-lg font-bold">Order invoice <span className="text-xs font-normal text-ink-muted">(sample)</span></h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close invoice" className="tap grid place-items-center rounded-xl">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto p-4">
          <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-ink-muted">Invoice</dt><dd className="naira break-all">{inv.number}</dd>
            <dt className="text-ink-muted">Date</dt><dd className="naira">{inv.date}</dd>
            <dt className="text-ink-muted">Hub</dt><dd>{inv.hub}</dd>
            <dt className="text-ink-muted">Farm</dt><dd>{inv.farm}</dd>
          </dl>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[320px] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-muted">
                  <th className="py-1 pr-2 font-medium">Item</th>
                  <th className="py-1 pr-2 text-right font-medium">Qty</th>
                  <th className="py-1 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {inv.lines.map((l) => (
                  <tr key={l.item} className="border-t border-emerald/10 align-top">
                    <td className="py-2 pr-2">
                      {l.item}
                      <div className="naira text-xs text-ink-muted">{formatNaira(l.unitPrice)} / {l.unit}</div>
                    </td>
                    <td className="naira py-2 pr-2 text-right">{l.qty}</td>
                    <td className="naira py-2 text-right whitespace-nowrap">{formatNaira(l.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-emerald/30">
                  <td colSpan={2} className="py-2 font-bold">Total</td>
                  <td className="naira py-2 text-right text-lg font-bold whitespace-nowrap text-gold">{formatNaira(inv.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-ink-muted">Generic active ingredients, no brands. Prices {PRICE_LABEL}. Confirm with the dealer.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-emerald/20 p-4">
          <button type="button" onClick={copy} className="tap glass inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
            <Copy className="size-4 text-emerald" aria-hidden /> Copy
          </button>
          <a href={whatsappLink(text)} target="_blank" rel="noopener noreferrer" className="tap inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-2 text-center text-sm font-bold text-slate-botanical">
            <MessageCircle className="size-4 shrink-0" aria-hidden /> Send order on WhatsApp
          </a>
          {copied && <p className="col-span-2 text-sm text-gold" role="status">{copied}</p>}
        </div>
      </div>
    </div>,
    document.body,
  )
}
