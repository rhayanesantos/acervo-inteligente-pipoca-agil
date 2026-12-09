export * from "./bot-user-agent";
export * from "./analytics.api.schema";
export * from "./content.schema";
export * from "./feedback-form.api.schema";
export * from "./feedback-form.schema";
export * from "./feedback-response.api.schema";
export * from "./feedback-response.schema";
export * from "./trail-progress.api.schema";
export * from "./trail.api.schema";
export * from "./user.api.schema";
export * from "./user.schema";
export * from "./video.api.schema";
export * from "./waitlist.api.schema";
export * from "./waitlist.schema";

import z from "zod";
import { $ZodErrorTree } from "zod/v4/core";

export const resultSchema = <T>(dataSchema: z.ZodType<T>) =>
  z.object({
    success: z.boolean(),
    data: dataSchema,
    code: z.number(),
    message: z.string().optional(),
    error: z.object({ errors: z.array(z.string()) }).optional(),
  });

export type Result<T = unknown> = {
  success: boolean;
  data?: T;
  code?: number;
  message?: string;
  error?: $ZodErrorTree<T>; // { errors: string[]; properties?: Record<string, { errors: string[] }> };
};
