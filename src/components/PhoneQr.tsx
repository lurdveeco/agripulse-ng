import { QRCodeSVG } from 'qrcode.react'
import { Smartphone } from 'lucide-react'
import { phoneUrl } from '../lib/phoneUrl'

/** "Try it on your phone": a QR code of this app's address (the laptop's Wi-Fi address in dev). */
export function PhoneQr({ compact = false }: { compact?: boolean }) {
  const p = phoneUrl(window.location.href, typeof __LAN_IP__ === 'undefined' ? null : __LAN_IP__)
  return (
    <div className={`flex items-center gap-3 ${compact ? '' : 'glass p-4'}`}>
      <div className="shrink-0 rounded-xl bg-white p-2">
        <QRCodeSVG value={p.url} size={compact ? 96 : 120} level="M" title={`QR code for ${p.url}`} />
      </div>
      <div className="min-w-0 text-sm">
        <p className="flex items-center gap-1.5 font-bold">
          <Smartphone className="size-4 text-emerald" aria-hidden /> Try it on your phone
        </p>
        <p className="naira mt-1 break-all text-xs text-ink-muted">{p.url}</p>
        {p.lan && <p className="mt-1 text-xs text-ink-muted">Your phone must be on the same Wi-Fi as this laptop.</p>}
        {p.unreachable && <p className="mt-1 text-xs text-gold">This address only works on this computer. Deploy the app to share it.</p>}
      </div>
    </div>
  )
}
