import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, ApiError } from "@/lib/api"
import type { Event } from "@/lib/types"
import { formatFullDate, seatsLabel } from "@/lib/format"

export function PrivateInvitePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [token] = useState(() => searchParams.get("token") ?? "")
  useEffect(() => {
    if (searchParams.has("token")) setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [event, setEvent] = useState<Event | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [verified, setVerified] = useState(false)

  async function verify(eventSubmit: React.FormEvent) {
    eventSubmit.preventDefault()
    setBusy(true); setError(""); setNotice("")
    try {
      const result = await api.privateInviteVerify(token, email)
      setEvent(result.event)
      setVerified(true)
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not verify this invitation.")
      setEvent(null); setVerified(false)
    } finally { setBusy(false) }
  }

  async function register(eventSubmit: React.FormEvent) {
    eventSubmit.preventDefault()
    setBusy(true); setError(""); setNotice("")
    try {
      const result = await api.privateInviteRegister(token, { name, email })
      setNotice(result.message)
      if (event) setEvent({ ...event, registered: event.registered + (result.alreadyRegistered ? 0 : 1), seatsRemaining: result.seatsRemaining })
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not complete registration.")
    } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-lg py-12">
      <Link to="/events" className="text-sm text-muted-foreground hover:text-foreground">← Back to Gather</Link>
      <div className="mt-6 rounded-xl border bg-card p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Private event invitation</p>
        <h1 className="mt-2 text-2xl font-semibold">You’re invited</h1>
        <p className="mt-2 text-sm text-muted-foreground">Enter the email address the organizer invited. Your access is checked privately before event details are shown.</p>
        {event && verified ? (
          <>
            <div className="mt-6 rounded-lg bg-muted/50 p-4">
              <h2 className="font-semibold">{event.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{formatFullDate(event.date)} · {event.location}</p>
              <p className="mt-2 text-sm">{event.description}</p>
              <p className="mt-3 text-xs text-muted-foreground">{seatsLabel(event.seatsRemaining)}</p>
            </div>
            <form onSubmit={register} className="mt-5 space-y-3">
              <label className="block text-sm font-medium">Your name<Input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)} className="mt-1" /></label>
              <label className="block text-sm font-medium">Invited email<Input type="email" required value={email} readOnly className="mt-1" /></label>
              <Button className="w-full" disabled={busy}>{busy ? "Please wait…" : "Register for this event"}</Button>
            </form>
          </>
        ) : (
          <form onSubmit={verify} className="mt-5 space-y-3">
            <label className="block text-sm font-medium">Email address<Input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-1" placeholder="you@example.com" /></label>
            <Button className="w-full" disabled={busy || !/^[a-f0-9]{64}$/.test(token)}>{busy ? "Checking…" : "Verify invitation"}</Button>
          </form>
        )}
        {error && <Alert variant="destructive" className="mt-4"><AlertDescription>{error}</AlertDescription></Alert>}
        {notice && <Alert className="mt-4"><AlertDescription>{notice}</AlertDescription></Alert>}
      </div>
    </div>
  )
}
