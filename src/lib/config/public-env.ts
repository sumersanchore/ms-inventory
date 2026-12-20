import { z } from "zod";

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_ORIGIN: z.string().trim().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_VERSION: z.string().trim().min(1).default("0.1.0"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(rawEnv: {
  NEXT_PUBLIC_APP_ORIGIN?: string | undefined;
  NEXT_PUBLIC_APP_VERSION?: string | undefined;
}): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_ORIGIN: rawEnv.NEXT_PUBLIC_APP_ORIGIN ?? "http://localhost:3000",
    NEXT_PUBLIC_APP_VERSION: rawEnv.NEXT_PUBLIC_APP_VERSION ?? "0.1.0",
  });
}
