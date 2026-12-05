import { describe, expect, it } from "vitest"

import { eventSchema, guestImportSchema, parseBody, participantSchema, registrationSchema } from "./validation"

const validEvent = {
  title: "Design Systems Meetup",
  description: "An evening of short talks about tokens and components.",
  date: "2030-05-04T18:00:00.000Z",
  location: "The Foundry",
  category: "Design",
  capacity: "40",
}

describe("eventSchema", () => {
  it("accepts a valid event and coerces capacity", () => {
    const result = eventSchema.safeParse(validEvent)
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.capacity).toBe(40)
  })

  it("defaults to a public event unless private is explicitly selected", () => {
    const result = eventSchema.safeParse(validEvent)
    expect(result.success && result.data.is_private).toBe(false)
    const privateResult = eventSchema.safeParse({ ...validEvent, is_private: true })
    expect(privateResult.success && privateResult.data.is_private).toBe(true)
  })

  it("rejects an unknown category", () => {
    expect(
      eventSchema.safeParse({ ...validEvent, category: "Space travel" }).success,
    ).toBe(false)
  })

  it("rejects a non-numeric capacity", () => {
    expect(eventSchema.safeParse({ ...validEvent, capacity: "many" }).success).toBe(
      false,
    )
  })
})

describe("registrationSchema", () => {
  it("trims and lowercases email addresses", () => {
    const result = registrationSchema.safeParse({
      name: "  Maya Chen ",
      email: "  MAYA@Example.COM ",
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({ name: "Maya Chen", email: "maya@example.com" })
    }
  })
})

describe("participantSchema", () => {
  it("accepts every declared team", () => {
    for (const team of ["devs", "security", "automation", "creatives"]) {
      expect(participantSchema.safeParse({ name: "Ada", team }).success).toBe(true)
    }
  })

  it("rejects an unknown team", () => {
    expect(
      participantSchema.safeParse({ name: "Ada", team: "marketing" }).success,
    ).toBe(false)
  })
})

describe("parseBody", () => {
  it("returns a field error for the first issue on each field", () => {
    const result = parseBody(registrationSchema, { name: "A", email: "nope" })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.fields.name).toBeTruthy()
      expect(result.fields.email).toBeTruthy()
    }
  })
})

describe("guestImportSchema", () => {
  it("normalizes and validates imported email addresses", () => {
    const result = guestImportSchema.safeParse({ emails: ["  FIRST@Example.com ", "second@example.com"] })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.emails).toEqual(["first@example.com", "second@example.com"])
  })

  it("rejects invalid addresses and oversized imports", () => {
    expect(guestImportSchema.safeParse({ emails: ["not-an-email"] }).success).toBe(false)
    expect(guestImportSchema.safeParse({ emails: Array.from({ length: 501 }, (_, i) => `person${i}@example.com`) }).success).toBe(false)
  })
})
