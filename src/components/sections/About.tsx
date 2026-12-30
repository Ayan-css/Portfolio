import { asset } from '@/lib/asset'
import { profile } from '@/lib/data'
import { useWindows } from '@/hooks/useWindowManager'
import { Timeline } from './Timeline'
import { ExternalLink, Pane, PrimaryButton } from '@/components/ui'

export function About() {
  const { open } = useWindows()

  return (
    <Pane>
      <h3 className="text-sub leading-snug font-semibold text-balance">{profile.lead}</h3>
      {profile.bio.map((paragraph) => (
        <p key={paragraph.slice(0, 24)} className="text-os-dim mt-4 leading-relaxed">
          {paragraph}
        </p>
      ))}

      <div className="mt-7 flex flex-wrap items-center gap-2.5">
        <PrimaryButton onClick={() => open('contact')}>Send me a message</PrimaryButton>
        <a href={asset(profile.resume)} download="Ayan-Ansari-resume.pdf" className="btn-quiet">
          Resume
        </a>
        <ExternalLink href={profile.github}>GitHub</ExternalLink>
        <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
      </div>
      <p className="text-os-dim mt-6">
        <a href={`mailto:${profile.email}`} className="hover:text-os-text underline underline-offset-4">
          {profile.email}
        </a>
      </p>
      <Timeline />
    </Pane>
  )
}
