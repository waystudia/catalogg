type Delivery = 'sent' | 'failed' | 'disabled';

export async function sendOwnerLoginEmail({
  redirectUrl,
  email,
  send
}: {
  redirectUrl?: string;
  email: string;
  send: (options: { email: string; options: { shouldCreateUser: false; emailRedirectTo: string } }) => Promise<{ error: unknown }>;
}): Promise<Delivery> {
  if (!redirectUrl) return 'disabled';
  try {
    const redirect = new URL(redirectUrl);
    if (redirect.protocol !== 'https:' || redirect.username || redirect.password || redirect.search || redirect.hash !== '#/owner-login') {
      return 'failed';
    }
    const { error } = await send({ email, options: { shouldCreateUser: false, emailRedirectTo: redirect.toString() } });
    return error ? 'failed' : 'sent';
  } catch {
    return 'failed';
  }
}
