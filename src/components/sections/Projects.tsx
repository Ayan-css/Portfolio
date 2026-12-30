import { asset } from '@/lib/asset'
import { X } from 'lucide-react'
import { projects, skillCategories } from '@/lib/data'
import { useSkillFilter } from '@/hooks/useSkillFilter'
import { usePip } from '@/hooks/usePip'
import { useWindows } from '@/hooks/useWindowManager'
import { ExternalLink, Pane, TechTag } from '@/components/ui'

export function Projects() {
  const { open } = useWindows()
  const { play, id: running } = usePip()
  const { active, clear } = useSkillFilter()
  const shown = active ? projects.filter((p) => p.skills.includes(active)) : projects
  const activeLabel = skillCategories.find((c) => c.id === active)?.label

  return (
    <Pane>
      {active && (
        <button type="button" onClick={clear} className="btn-quiet mb-6 inline-flex items-center gap-2">
          Showing {activeLabel}
          <X size={16} strokeWidth={2} />
        </button>
      )}

      <ul className="divide-os-line -my-7 divide-y">
        {shown.map((project) => (
          <li key={project.id} className="flex flex-col gap-4 py-7 sm:flex-row sm:gap-6">
            <img src={asset(`/icons/${project.id}.svg`)} alt="" width={64} height={64} className="h-16 w-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <h3 className="text-sub leading-tight font-semibold">{project.name}</h3>
              <p className="mt-2.5 leading-relaxed">{project.summary}</p>
              <p className="text-os-dim mt-2.5 leading-relaxed">{project.stage}</p>
              <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1.5">
                {project.stack.map((name) => (
                  <TechTag key={name} name={name} />
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => play(project.id)}
                  className="btn-quiet is-strong"
                  aria-pressed={running === project.id}
                >
                  {running === project.id ? 'Running' : project.live.preview ? 'Run the preview' : 'Run it here'}
                </button>
                {project.id === 'printok' && (
                  <button type="button" onClick={() => open('printok')} className="btn-quiet">
                    How it works
                  </button>
                )}
                {project.repo && <ExternalLink href={project.repo}>Source</ExternalLink>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Pane>
  )
}
