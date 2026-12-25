import { EmailSchema } from '@barakah/shared';
import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { OAuthState } from './oauth-state.js';
import { UsersService } from './users.service.js';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const PROVIDER = 'google';
const TIMEOUT_MS = 10_000;

/** The id_token claims we use. An address Google has not verified could be anyone's. */
const ClaimsSchema = z.object({
  sub: z.string().min(1),
  email: EmailSchema,
  email_verified: z.literal(true),
  name: z.string().optional(),
  /** The organisation whose Google Workspace the account belongs to. */
  hd: z.string().optional(),
});
type Claims = z.infer<typeof ClaimsSchema>;

/** The address belongs to someone who signs in another way, and Google cannot vouch for it. */
export class GoogleEmailTakenError extends Error {}

/**
 * Whether Google itself runs the mailbox. Any other address it checked only once, when the Google
 * account was made; whoever has the address now may be someone else.
 */
const managesMailbox = ({ email, hd }: Claims): boolean => {
  const domain = email.slice(email.lastIndexOf('@') + 1);
  return domain === 'gmail.com' || domain === hd?.toLowerCase();
};

/** Google's OAuth code flow. */
@Injectable()
export class GoogleService {
  private readonly keys;
  private readonly redirectUri: string;

  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(UsersService) private readonly users: UsersService,
  ) {
    this.keys = createRemoteJWKSet(new URL(env.GOOGLE_JWKS_URL));
    this.redirectUri = `${env.API_PUBLIC_URL}/auth/google/callback`;
  }

  /** Google's page where the person chooses an account. */
  authorizeUrl(state: string): string {
    const query = new URLSearchParams({
      client_id: this.env.GOOGLE_CLIENT_ID as string,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
    });
    return `${AUTHORIZE_URL}?${query}`;
  }

  /** The person behind the code Google sent back. Throws if anything about it is wrong. */
  async userForCode(code: string, locale: OAuthState['locale']): Promise<User> {
    const claims = await this.claimsForCode(code);
    const account = { provider: PROVIDER, subject: claims.sub };
    const linked = await this.prisma.oAuthAccount.findUnique({
      where: { provider_subject: account },
      select: { user: true },
    });
    if (linked) return linked.user;

    if (
      !managesMailbox(claims) &&
      (await this.prisma.user.count({ where: { email: claims.email } })) > 0
    ) {
      throw new GoogleEmailTakenError('The address has an account, and Google does not manage it');
    }
    const user = await this.users.findOrCreateByEmail(claims.email, claims.name, locale);
    await this.prisma.oAuthAccount.upsert({
      where: { provider_subject: account },
      create: { ...account, userId: user.id },
      update: {},
    });
    return user;
  }

  private async claimsForCode(code: string): Promise<Claims> {
    const res = await fetch(this.env.GOOGLE_TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: this.env.GOOGLE_CLIENT_ID as string,
        client_secret: this.env.GOOGLE_CLIENT_SECRET as string,
        code,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Google refused the code (HTTP ${res.status})`);
    const { id_token } = z.object({ id_token: z.string() }).parse(await res.json());
    const { payload } = await jwtVerify(id_token, this.keys, {
      issuer: ISSUERS,
      audience: this.env.GOOGLE_CLIENT_ID as string,
      algorithms: ['RS256'],
    });
    return ClaimsSchema.parse(payload);
  }
}
