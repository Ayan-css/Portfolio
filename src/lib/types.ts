export type SkillCategoryId =
  | 'languages'
  | 'frontend'
  | 'backend'
  | 'databases'
  | 'cloud'
  | 'tools'

export interface SkillCategory {
  id: SkillCategoryId
  label: string
  icon: string
  items: { name: string }[]
}

export type ProjectId = 'printok' | 'stacky' | 'jamaat-saathi'

export interface Project {
  id: ProjectId
  name: string
  /** The project's own colour. The site's accent stays out of its way. */
  color: string
  tagline: string
  summary: string
  stage: string
  /** Empty when the site is private. */
  url: string
  repo: string
  live: {
    src: string
    /** The shape the player takes. */
    view: 'desktop' | 'phone'
    /** A demo with made-up data rather than the running site. */
    preview?: boolean
    /** Shown when the site does not allow this one to frame it. */
    still?: string
    stillAlt?: string
  }
  stack: string[]
  skills: SkillCategoryId[]
}

export interface Fact {
  label: string
  detail: string
}

export interface Decision {
  id: string
  title: string
  detail: string
}

export type TimelineKind = 'education' | 'leadership' | 'teaching' | 'certification'

export interface TimelineEntry {
  id: string
  kind: TimelineKind
  title: string
  org: string
  period: string
  status: string
  detail: string
  current: boolean
}

export interface Profile {
  name: string
  short: string
  location: string
  email: string
  github: string
  githubHandle: string
  linkedin: string
  linkedinHandle: string
  resume: string
  lead: string
  beat: string
  bio: string[]
}
