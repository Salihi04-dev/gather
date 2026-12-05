import { useEffect, useState } from "react"
import { Copy, Trash2, Users } from "lucide-react"

import { api, ApiError } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { Event } from "@/lib/types"

type GuestSummary = Awaited<ReturnType<typeof api.eventGuests>>

export function GuestListDialog({ event, open, onOpenChange }: { event: Event | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [summary, setSummary] = useState<GuestSummary | null>(null)
  const [emails, setEmails] = useState("")
  const [inviteUrl, setInviteUrl] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function load() {
    if (!event) return
    try { setSummary(await api.eventGuests(event.id)); setError("") }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "Could not load guest list.") }
  }
  useEffect(() => { if (open) void load() }, [open, event?.id])

  async function addGuests(e: React.FormEvent) {
    e.preventDefault()
    if (!event) return
    const parsed = emails.split(/[\s,;]+/).map(x=>x.trim().toLowerCase()).filter(Boolean)
    setBusy(true); setError("")
    try { setSummary(await api.addEventGuests(event.id, parsed)); setEmails("") }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "Could not import guests.") }
    finally { setBusy(false) }
  }
  async function removeGuest(id: number) {
    if (!event) return
    try { setSummary(await api.removeEventGuest(event.id, id)) }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "Could not remove guest.") }
  }
  async function generateInvite() {
    if (!event) return
    setBusy(true); setError("")
    try { const result = await api.createEventInvite(event.id); setInviteUrl(result.inviteUrl) }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "Could not create invite link.") }
    finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>Guest list · {event?.title}</DialogTitle><DialogDescription>Only listed email addresses can register through this private invitation.</DialogDescription></DialogHeader>
        {summary && <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-muted/50 p-3"><p className="text-xl font-semibold">{summary.invited}</p><p className="text-xs text-muted-foreground">Invited</p></div>
          <div className="rounded-lg bg-muted/50 p-3"><p className="text-xl font-semibold">{summary.admitted}</p><p className="text-xs text-muted-foreground">Admitted</p></div>
          <div className="rounded-lg bg-muted/50 p-3"><p className="text-xl font-semibold">{summary.remaining}</p><p className="text-xs text-muted-foreground">Not registered</p></div>
        </div>}
        <form onSubmit={addGuests} className="space-y-2">
          <label className="text-sm font-medium">Paste guest emails</label>
          <textarea value={emails} onChange={e=>setEmails(e.target.value)} rows={4} placeholder="One email per line, or separate with commas/spaces" className="w-full rounded-md border bg-background p-3 text-sm" />
          <Button disabled={busy || !emails.trim()}>{busy ? "Saving…" : "Import guests"}</Button>
        </form>
        <div className="rounded-lg border p-3">
          <p className="text-sm font-medium">Private invitation link</p>
          <p className="mt-1 text-xs text-muted-foreground">Generating a new link invalidates the previous one.</p>
          {inviteUrl ? <div className="mt-2 flex gap-2"><input readOnly value={inviteUrl} className="min-w-0 flex-1 rounded-md border bg-muted px-2 text-xs" /><Button type="button" variant="outline" size="icon" onClick={()=>void navigator.clipboard.writeText(inviteUrl)}><Copy className="h-4 w-4" /></Button></div> : <Button type="button" variant="outline" className="mt-2" disabled={busy} onClick={()=>void generateInvite()}>{busy ? "Generating…" : "Generate invite link"}</Button>}
        </div>
        {summary && <div className="space-y-2">
          <p className="text-sm font-medium">Guests ({summary.invited})</p>
          <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
            {summary.guests.map(guest=><li key={guest.id} className="flex items-center gap-2 px-3 py-2 text-sm"><span className="min-w-0 flex-1 truncate">{guest.email}</span><span className={guest.admitted ? "text-xs text-emerald-700" : "text-xs text-muted-foreground"}>{guest.admitted ? "Admitted" : "Invited"}</span><Button type="button" variant="ghost" size="icon" aria-label={`Remove ${guest.email}`} onClick={()=>void removeGuest(guest.id)}><Trash2 className="h-4 w-4" /></Button></li>)}
          </ul>
        </div>}
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      </DialogContent>
    </Dialog>
  )
}
