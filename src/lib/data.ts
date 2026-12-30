import profileJson from '@/data/profile.json'
import skillsJson from '@/data/skills.json'
import projectsJson from '@/data/projects.json'
import timelineJson from '@/data/timeline.json'
import type { Decision, Fact, Profile, Project, SkillCategory, TimelineEntry } from './types'

/**
 * Single typed entry point for the JSON. The files are hand-authored, so the
 * casts are the boundary where loose JSON becomes the typed shapes above —
 * change a file and TypeScript stops helping only here, not everywhere.
 */
export const profile = profileJson as Profile
export const skillCategories = skillsJson.categories as SkillCategory[]
export const projects = projectsJson.projects as Project[]
export const decisions = projectsJson.decisions as Decision[]
export const proof = projectsJson.proof as Fact[]
export const timeline = timelineJson.entries as TimelineEntry[]
