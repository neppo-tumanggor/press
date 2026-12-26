import { z } from "zod";

/** What a command says happened. The payload holds IDs and paths: no personal data or content. */
export const newEvent = z.strictObject({
  type: z.string().min(1),
  // PostgreSQL holds 32 bits.
  version: z.int32().positive(),
  actorId: z.uuid().optional(),
  payload: z.record(z.string(), z.json()),
});

export type NewEvent = z.input<typeof newEvent>;
