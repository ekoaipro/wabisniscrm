/** Only allow Meta-hosted HTTPS onboarding links configured by the operator. */
export function hostedSignupUrl(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim());
    if (
      url.protocol !== 'https:' ||
      !['business.facebook.com', 'www.facebook.com', 'facebook.com'].includes(url.hostname) ||
      url.username || url.password || url.port || url.hash
    ) return null;
    return url.href;
  } catch {
    return null;
  }
}
