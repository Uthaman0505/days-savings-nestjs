/** Absolute access-token lifetime from successful login or registration. */
export const ACCESS_TOKEN_TTL = '120h';
export const ACCESS_TOKEN_TTL_SECONDS = 120 * 60 * 60;

export function assertJwtSecretConfigured(
  secret: string | undefined | null,
): void {
  if (!secret || !secret.trim()) {
    throw new Error('JWT_SECRET is required');
  }
}
