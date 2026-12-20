import { z } from "zod";
import { FORGE_TOOLS } from "./forge-tools";
import { PROJECT_TYPES } from "./types";

const shortText = z.string().trim().max(400);

/** Shared by /api/os/forge, /api/os/studio and the MCP tool. */
export const forgeSchema = z
  .object({
    type: z.enum(PROJECT_TYPES),
    description: z.string().trim().min(4).max(600),
    audience: shortText.optional(),
    style: shortText.optional(),
    tool: z.enum(FORGE_TOOLS),
    business: z
      .object({
        name: shortText.optional(),
        field: shortText.optional(),
        city: shortText.optional(),
        phone: z.string().trim().max(40).optional(),
        services: z.array(z.string().trim().max(80)).max(12).optional(),
        usp: shortText.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

