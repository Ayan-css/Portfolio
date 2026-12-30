import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { profile } from '@/lib/data'
import {
  emailConfigured,
  looksLikeEmail,
  mailtoFallback,
  sendMessage,
  type Message,
} from '@/lib/contact'
import { ExternalLink, Pane } from '@/components/ui'

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; text: string; retryHref?: string }

const EMPTY: Message = { name: '', email: '', message: '' }

export function Contact() {
  const [form, setForm] = useState<Message>(EMPTY)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const set = (key: keyof Message) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()

    if (!form.name.trim() || !form.message.trim()) {
      setStatus({ kind: 'error', text: 'Add your name and a message.' })
      return
    }
    if (!looksLikeEmail(form.email)) {
      setStatus({ kind: 'error', text: 'That email address doesn’t look right.' })
      return
    }

    // No mail service wired up? Hand over a pre-filled mailto rather than pretending to send.
    if (!emailConfigured) {
      window.location.href = mailtoFallback(form)
      setStatus({ kind: 'sent' })
      return
    }

    setStatus({ kind: 'sending' })
    try {
      await sendMessage(form)
      setStatus({ kind: 'sent' })
      setForm(EMPTY)
    } catch {
      setStatus({
        kind: 'error',
        text: 'The message didn’t go through.',
        retryHref: mailtoFallback(form),
      })
    }
  }

  if (status.kind === 'sent') {
    return (
      <Pane>
        <div className="text-body leading-[2]">
          <motion.p
            role="status"
            aria-live="polite"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-tech-node"
          >
            {emailConfigured
              ? 'Sent. I’ll get back to you.'
              : 'Your mail app should be open with the message ready. Press send there to finish.'}
          </motion.p>
          <button
            type="button"
            onClick={() => setStatus({ kind: 'idle' })}
            className="text-os-faint hover:text-os-text mt-4 transition-colors duration-150"
          >
            Write another
          </button>
        </div>
      </Pane>
    )
  }

  const sending = status.kind === 'sending'

  return (
    <Pane>
      <form onSubmit={onSubmit} className="text-body">
        <h3 className="text-sub mb-5 leading-snug font-semibold">Tell me what you’re building.</h3>

        <Field label="Name" value={form.name} onChange={set('name')} disabled={sending} />
        <Field
          label="Email"
          type="email"
          value={form.email}
          onChange={set('email')}
          disabled={sending}
        />
        <Field
          label="Message"
          value={form.message}
          onChange={set('message')}
          disabled={sending}
          multiline
        />

        <p role="status" aria-live="polite" className="sr-only">
          {sending ? 'sending message' : status.kind === 'error' ? `error: ${status.text}` : ''}
        </p>

        {status.kind === 'error' && (
          <p className="mt-3 text-body text-os-text">
            {status.text}
            {status.retryHref && (
              <>
                {' '}
                <a href={status.retryHref} className="underline underline-offset-2">
                  Send it from your mail app instead
                </a>
              </>
            )}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="btn-primary mt-3 disabled:opacity-60"
        >
          {sending ? 'Sending' : 'Send message'}
        </button>

        {!emailConfigured && (
          <p className="text-os-faint mt-3 text-body leading-relaxed">
            This opens your own mail app with the message ready to send.
          </p>
        )}
      </form>

      <div className="border-os-line mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-6">
        <a href={`mailto:${profile.email}`} className="underline underline-offset-4">
          {profile.email}
        </a>
        <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
        <ExternalLink href={profile.github}>GitHub</ExternalLink>
      </div>
    </Pane>
  )
}

function Field({
  label,
  value,
  onChange,
  disabled,
  multiline,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled: boolean
  multiline?: boolean
  type?: string
}) {
  const shared = 'field'

  return (
    <label className="mb-4 block font-medium">
      {label}
      {multiline ? (
        <textarea
          rows={4}
          required
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={`${shared} resize-none`}
        />
      ) : (
        <input
          type={type}
          autoComplete={type === 'email' ? 'email' : 'name'}
          required
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={shared}
        />
      )}
    </label>
  )
}
