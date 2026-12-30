import { motion } from 'framer-motion'
import { Award, GraduationCap, Presentation, Users, type LucideIcon } from 'lucide-react'
import { timeline } from '@/lib/data'
import type { TimelineKind } from '@/lib/types'
import { SectionHead } from '@/components/ui'

const KIND: Record<TimelineKind, { Icon: LucideIcon; label: string }> = {
  education: { Icon: GraduationCap, label: 'Education' },
  leadership: { Icon: Users, label: 'Leadership' },
  teaching: { Icon: Presentation, label: 'Teaching' },
  certification: { Icon: Award, label: 'Certification' },
}

export function Timeline() {
  return (
    <section className="mt-10">
      <SectionHead title="College, teaching and certificates" />

      <ol className="relative">
        <span aria-hidden className="bg-os-line absolute top-2 bottom-2 left-[7px] w-px" />

        {timeline.map((entry, index) => {
          const { Icon, label } = KIND[entry.kind]
          return (
            <motion.li
              key={entry.id}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05, duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative pb-6 pl-8 last:pb-0"
            >
              <span
                aria-hidden
                className="bg-os-bg absolute top-1.5 left-0 grid h-[15px] w-[15px] place-items-center rounded-full border border-os-line-strong"
                
              >
                <span
                  className={`h-[7px] w-[7px] rounded-full ${entry.current ? 'bg-accent' : 'bg-os-line-strong'}`}
                  
                />
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <Icon size={16} strokeWidth={1.9} />
                <span
                  className="chrome text-body"
                >
                  {label}
                </span>
                {entry.period && (
                  <span className="chrome text-os-faint text-body">{entry.period}</span>
                )}
              </div>

              <h4 className="mt-1.5 text-body leading-snug font-semibold">{entry.title}</h4>
              {entry.org && <p className="text-os-dim mt-0.5 text-body">{entry.org}</p>}

              {(entry.status || entry.detail) && (
                <p className="chrome text-os-faint mt-2 text-body">
                  {[entry.status, entry.detail].filter(Boolean).join('. ')}
                </p>
              )}
            </motion.li>
          )
        })}
      </ol>
    </section>
  )
}
