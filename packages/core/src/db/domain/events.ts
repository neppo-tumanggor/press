import { z } from "zod";

/** What a command says happened. The payload holds IDs only: no personal data and no content. */
export const newEvent = z.strictObject({
  type: z.string().min(1),
  version: z.int().positive(),
  actorId: z.uuid().optional(),
  payload: z.record(z.string(), z.json()),
});

export type NewEvent = z.input<typeof newEvent>;
