import { all, first, hashToken, run, type D1Database } from "./d1"

export interface GuestEntry {
  id: number
  email: string
  created_at: string
  admitted: boolean
}

export interface GuestListSummary {
  guests: GuestEntry[]
  invited: number
  admitted: number
  remaining: number
}

function randomToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
}

export async function issueEventInvite(
  db: D1Database,
  eventId: number,
  organizerId: number,
): Promise<string | null> {
  const event = await first<{ id: number }>(
    db,
    "SELECT id FROM events WHERE id = ? AND organizer_id = ? AND is_private = 1",
    eventId,
    organizerId,
  )
  if (!event) return null

  const token = randomToken()
  await run(
    db,
    `INSERT INTO event_invites (event_id, token_hash)
     VALUES (?, ?)
     ON CONFLICT(event_id) DO UPDATE SET
       token_hash = excluded.token_hash,
       created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    eventId,
    await hashToken(token),
  )
  return token
}

export async function findGuestInviteEvent(
  db: D1Database,
  token: string,
  email: string,
): Promise<number | null> {
  const tokenHash = await hashToken(token)
  const row = await first<{ event_id: number }>(
    db,
    `SELECT i.event_id
       FROM event_invites i
       JOIN events e ON e.id = i.event_id
       JOIN event_guests g ON g.event_id = e.id
      WHERE i.token_hash = ? AND g.email = ? AND e.is_private = 1`,
    tokenHash,
    email.trim().toLowerCase(),
  )
  return row?.event_id ?? null
}

export async function registerGuestForPrivateEvent(
  db: D1Database,
  eventId: number,
  token: string,
  name: string,
  email: string,
): Promise<"registered" | "already_registered" | "not_allowed" | "event_past" | "full"> {
  const normalizedEmail = email.trim().toLowerCase()
  const tokenHash = await hashToken(token)

  const allowed = await first<{ event_id: number }>(
    db,
    `SELECT e.id AS event_id
       FROM events e
       JOIN event_invites i ON i.event_id = e.id
       JOIN event_guests g ON g.event_id = e.id
      WHERE e.id = ? AND e.is_private = 1
        AND i.token_hash = ? AND g.email = ?`,
    eventId,
    tokenHash,
    normalizedEmail,
  )
  if (!allowed) return "not_allowed"

  const existing = await first<{ id: number }>(
    db,
    "SELECT id FROM registrations WHERE event_id = ? AND lower(email) = ?",
    eventId,
    normalizedEmail,
  )
  if (existing) return "already_registered"

  try {
    const result = await run(
      db,
      `INSERT INTO registrations (event_id, name, email)
       SELECT ?, ?, ?
        WHERE EXISTS (
          SELECT 1
            FROM events e
            JOIN event_invites i ON i.event_id = e.id
            JOIN event_guests g ON g.event_id = e.id
           WHERE e.id = ? AND e.is_private = 1 AND e.date >= ?
             AND i.token_hash = ? AND g.email = ?
        )
          AND (SELECT COUNT(*) FROM registrations WHERE event_id = ?)
              < (SELECT capacity FROM events WHERE id = ?)`,
      eventId,
      name,
      normalizedEmail,
      eventId,
      new Date().toISOString(),
      tokenHash,
      normalizedEmail,
      eventId,
      eventId,
    )
    if (result.meta.changes > 0) return "registered"
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.includes("UNIQUE constraint failed")) return "already_registered"
    throw error
  }

  const event = await first<{ date: string; capacity: number }>(
    db,
    "SELECT date, capacity FROM events WHERE id = ? AND is_private = 1",
    eventId,
  )
  if (!event) return "not_allowed"
  if (Date.parse(event.date) < Date.now()) return "event_past"
  const count = await first<{ total: number }>(
    db,
    "SELECT COUNT(*) AS total FROM registrations WHERE event_id = ?",
    eventId,
  )
  return (count?.total ?? 0) >= event.capacity ? "full" : "not_allowed"
}

export async function addEventGuests(
  db: D1Database,
  eventId: number,
  emails: string[],
): Promise<void> {
  for (let offset = 0; offset < emails.length; offset += 100) {
    const statements = emails.slice(offset, offset + 100).map((email) =>
      db.prepare(
        "INSERT INTO event_guests (event_id, email) VALUES (?, ?) ON CONFLICT(event_id, email) DO NOTHING",
      ).bind(eventId, email),
    )
    await db.batch(statements)
  }
}

export async function listEventGuests(
  db: D1Database,
  eventId: number,
): Promise<GuestListSummary> {
  const guests = await all<GuestEntry>(
    db,
    `SELECT g.id, g.email, g.created_at,
            CASE WHEN r.id IS NULL THEN 0 ELSE 1 END AS admitted
       FROM event_guests g
       LEFT JOIN registrations r
         ON r.event_id = g.event_id AND lower(r.email) = g.email
      WHERE g.event_id = ?
      ORDER BY g.email COLLATE NOCASE ASC`,
    eventId,
  )
  const admitted = guests.filter((guest) => Boolean(guest.admitted)).length
  return {
    guests: guests.map((guest) => ({ ...guest, admitted: Boolean(guest.admitted) })),
    invited: guests.length,
    admitted,
    remaining: guests.length - admitted,
  }
}

export async function removeEventGuest(
  db: D1Database,
  eventId: number,
  guestId: number,
): Promise<boolean> {
  const result = await run(
    db,
    "DELETE FROM event_guests WHERE id = ? AND event_id = ?",
    guestId,
    eventId,
  )
  return result.meta.changes > 0
}
