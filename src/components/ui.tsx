import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'

export function TechTag({ name }: { name: string }) {
  return <span className="border-os-line text-os-dim border px-2 py-0.5 whitespace-nowrap">{name}</span>
}

/** The accent belongs to this button alone, and a window has at most one. */
export function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="btn-primary">
      {children}
    </button>
  )
}

export function SectionHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <h3 className="text-sub leading-snug font-semibold text-balance">{title}</h3>
      {children && <p className="text-os-dim mt-2.5 leading-relaxed">{children}</p>}
    </header>
  )
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="btn-quiet inline-flex items-center gap-1.5">
      {children}
      <ArrowUpRight size={16} strokeWidth={2} />
    </a>
  )
}

/** Window body padding, applied identically everywhere so modules line up. */
export function Pane({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`p-6 sm:p-7 ${className}`}>{children}</div>
}
