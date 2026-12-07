import { randomBytes } from "node:crypto";
import { SESSION_TTL_MS } from "@/lib/retail/constants";

export type VerifiedIdentity = { uid: string; email: string; emailVerified: boolean };

export class IdentityError extends Error {
  constructor(readonly reason: "invalid-link" | "email-mismatch" | "unverified" | "provider") {
    super(`Identity ${reason}`);
  }
}

/**
 * Passwordless email-link identity. Production uses Firebase Authentication on the
 * existing `berryfuse` project; the provider issues and verifies every credential.
 */
export interface IdentityProvider {
  /** Asks the provider for a one-time email-link code bound to this email. */
  createSignInCode(email: string, continueUrl: string): Promise<string>;
  /** Exchanges the code; the provider checks it was issued for this email. Returns an ID token. */
  completeSignIn(email: string, code: string): Promise<string>;
  createSession(idToken: string): Promise<{ cookie: string; identity: VerifiedIdentity }>;
  /** Returns null for invalid, expired or revoked sessions. */
  verifySession(cookie: string): Promise<VerifiedIdentity | null>;
  revokeSessions(uid: string): Promise<void>;
}

/** In-memory identity provider for automated tests. */
export class FakeIdentityProvider implements IdentityProvider {
  private codes = new Map<string, { email: string; used: boolean }>();
  private tokens = new Map<string, VerifiedIdentity>();
  private sessions = new Map<string, { identity: VerifiedIdentity; generation: number }>();
  private generations = new Map<string, number>();
  private uids = new Map<string, string>();
  readonly issued: { email: string; code: string; continueUrl: string }[] = [];

  uidFor(email: string): string {
    const key = email.toLowerCase();
    let uid = this.uids.get(key);
    if (!uid) {
      uid = `uid_${randomBytes(6).toString("hex")}`;
      this.uids.set(key, uid);
    }
    return uid;
  }

  async createSignInCode(email: string, continueUrl: string) {
    const code = randomBytes(18).toString("base64url");
    this.codes.set(code, { email: email.toLowerCase(), used: false });
    this.issued.push({ email: email.toLowerCase(), code, continueUrl });
    return code;
  }

  async completeSignIn(email: string, code: string) {
    const entry = this.codes.get(code);
    if (!entry || entry.used) throw new IdentityError("invalid-link");
    if (entry.email !== email.toLowerCase()) throw new IdentityError("email-mismatch");
    entry.used = true;
    const token = `idt_${randomBytes(12).toString("hex")}`;
    this.tokens.set(token, { uid: this.uidFor(entry.email), email: entry.email, emailVerified: true });
    return token;
  }

  async createSession(idToken: string) {
    const identity = this.tokens.get(idToken);
    if (!identity) throw new IdentityError("invalid-link");
    this.tokens.delete(idToken);
    const cookie = `sess_${randomBytes(16).toString("hex")}`;
    this.sessions.set(cookie, { identity, generation: this.generations.get(identity.uid) ?? 0 });
    return { cookie, identity };
  }

  async verifySession(cookie: string) {
    const session = this.sessions.get(cookie);
    if (!session) return null;
    if ((this.generations.get(session.identity.uid) ?? 0) !== session.generation) return null;
    return session.identity;
  }

  async revokeSessions(uid: string) {
    this.generations.set(uid, (this.generations.get(uid) ?? 0) + 1);
  }
}

export async function firebaseIdentityProvider(options: {
  apiKey: string | null;
  emulatorHost: string | null;
}): Promise<IdentityProvider> {
  const { getAuth } = await import("firebase-admin/auth");
  const { firebaseApp } = await import("@/lib/firestore-launch-signups");
  const auth = getAuth(firebaseApp());
  const base = options.emulatorHost
    ? `http://${options.emulatorHost}/identitytoolkit.googleapis.com`
    : "https://identitytoolkit.googleapis.com";
  const key = options.apiKey ?? "emulator";

  return {
    async createSignInCode(email, continueUrl) {
      const link = await auth.generateSignInWithEmailLink(email, { url: continueUrl, handleCodeInApp: true });
      const code = new URL(link).searchParams.get("oobCode");
      if (!code) throw new IdentityError("provider");
      return code;
    },
    async completeSignIn(email, code) {
      let response: Response;
      try {
        response = await fetch(`${base}/v1/accounts:signInWithEmailLink?key=${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, oobCode: code }),
          signal: AbortSignal.timeout(8000),
        });
      } catch {
        throw new IdentityError("provider");
      }
      const payload = (await response.json().catch(() => null)) as {
        idToken?: string;
        error?: { message?: string };
      } | null;
      if (!response.ok || !payload?.idToken) {
        const message = payload?.error?.message ?? "";
        if (/INVALID_OOB_CODE|EXPIRED_OOB_CODE|INVALID_EMAIL|EMAIL_NOT_FOUND/.test(message)) {
          throw new IdentityError(message.includes("EMAIL") ? "email-mismatch" : "invalid-link");
        }
        throw new IdentityError("provider");
      }
      return payload.idToken;
    },
    async createSession(idToken) {
      const decoded = await auth.verifyIdToken(idToken, true);
      if (!decoded.email) throw new IdentityError("unverified");
      if (!decoded.email_verified) throw new IdentityError("unverified");
      const cookie = await auth.createSessionCookie(idToken, { expiresIn: SESSION_TTL_MS });
      return { cookie, identity: { uid: decoded.uid, email: decoded.email.toLowerCase(), emailVerified: true } };
    },
    async verifySession(cookie) {
      try {
        const decoded = await auth.verifySessionCookie(cookie, true);
        if (!decoded.email) return null;
        return { uid: decoded.uid, email: decoded.email.toLowerCase(), emailVerified: Boolean(decoded.email_verified) };
      } catch {
        return null;
      }
    },
    async revokeSessions(uid) {
      await auth.revokeRefreshTokens(uid);
    },
  };
}
