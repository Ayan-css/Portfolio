import { asset } from '@/lib/asset'
import { FileDown } from 'lucide-react'
import { profile, projects } from '@/lib/data'
import { usePip } from '@/hooks/usePip'

/** The three projects sit on the desktop. One click and they are running. */
export function DesktopIcons() {
  const { play } = usePip()

  return (
    <ul className="desk-icons">
      {projects.map((project) => (
        <li key={project.id}>
          <button type="button" data-live-id={project.id} onClick={() => play(project.id)} className="desk-icon">
            <img src={asset(`/icons/${project.id}.svg`)} alt="" width={48} height={48} />
            {project.name}
          </button>
        </li>
      ))}
      <li>
        <a href={asset(profile.resume)} download="Ayan-Ansari-resume.pdf" className="desk-icon">
          <span className="desk-glyph">
            <FileDown size={24} strokeWidth={1.6} />
          </span>
          Resume
        </a>
      </li>
    </ul>
  )
}
