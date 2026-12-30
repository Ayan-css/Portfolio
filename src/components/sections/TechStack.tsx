import { motion } from 'framer-motion'
import {
  Cloud,
  Code2,
  Database,
  Layout,
  Server,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { skillCategories } from '@/lib/data'
import { useSkillFilter } from '@/hooks/useSkillFilter'
import { useWindows } from '@/hooks/useWindowManager'
import { TechTag, SectionHead, Pane } from '@/components/ui'

const ICONS: Record<string, LucideIcon> = {
  code: Code2,
  layout: Layout,
  server: Server,
  database: Database,
  cloud: Cloud,
  wrench: Wrench,
}

export function TechStack() {
  const { active, toggle } = useSkillFilter()
  const { open } = useWindows()

  return (
    <Pane>
      <SectionHead title="What I build with">
        Pick a group to see which projects use it.
      </SectionHead>

      <div className="grid gap-3 sm:grid-cols-2">
        {skillCategories.map((category, index) => {
          const Icon = ICONS[category.icon] ?? ICONS.code
          const isActive = active === category.id

          return (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.035, duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  toggle(category.id)
                  if (!isActive) open('projects')
                }}
                className={`h-full w-full rounded-lg border p-4 text-left transition-colors duration-150 ${
                  isActive ? 'border-os-text bg-os-raised' : 'border-os-line bg-os-raised/40 hover:border-os-line-strong'
                }`}
              >
                <div className="mb-3 flex items-center gap-2">
                  <Icon
                    size={18}
                    strokeWidth={1.9}
                  />
                  <span
                    className="chrome text-body"
                  >
                    {category.label}
                  </span>
                  <span className="chrome text-os-faint ml-auto text-body">
                    {category.items.length}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {category.items.map((item) => (
                    <TechTag key={item.name} name={item.name} />
                  ))}
                </div>
              </button>
            </motion.div>
          )
        })}
      </div>

    </Pane>
  )
}
