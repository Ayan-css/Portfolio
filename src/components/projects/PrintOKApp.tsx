import { useState } from 'react'
import { decisions, projects, proof } from '@/lib/data'
import { usePip } from '@/hooks/usePip'
import { ExternalLink, PrimaryButton } from '@/components/ui'
import { ArchitectureDiagram } from './ArchitectureDiagram'

const project = projects[0]

/** How PrintOK works. The product itself runs in the player, not as a copy in here. */
export function PrintOKApp() {
  const { play } = usePip()
  const [selected, setSelected] = useState<string>(decisions[0].id)

  return (
    <div className="p-6 sm:p-7">
      <h3 className="text-sub leading-snug font-semibold text-balance">{project.tagline}</h3>
      <p className="text-os-dim mt-3 leading-relaxed">{project.summary}</p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <PrimaryButton onClick={() => play('printok', true)}>Open it full size</PrimaryButton>
        <ExternalLink href={project.url}>printok.store</ExternalLink>
        <ExternalLink href={project.repo}>Source</ExternalLink>
      </div>

      <h4 className="text-sub mt-10 leading-snug font-semibold">Three rules keep it honest</h4>
      <div className="mt-4">
        <ArchitectureDiagram selected={selected} />
      </div>
      <ul className="mt-4 space-y-2">
        {decisions.map((decision) => {
          const on = decision.id === selected
          return (
            <li key={decision.id} className={on ? 'rule is-on' : 'rule'}>
              <button type="button" aria-expanded={on} onClick={() => setSelected(decision.id)}>
                {decision.title}
              </button>
              {on && <p className="text-os-dim leading-relaxed">{decision.detail}</p>}
            </li>
          )
        })}
      </ul>

      <h4 className="text-sub mt-10 leading-snug font-semibold">What you can check</h4>
      <dl className="mt-3">
        {proof.map((item) => (
          <div key={item.label} className="border-os-line grid gap-x-6 gap-y-1 border-t py-3.5 sm:grid-cols-[160px_1fr]">
            <dt className="font-semibold">{item.label}</dt>
            <dd className="text-os-dim leading-relaxed">{item.detail}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
