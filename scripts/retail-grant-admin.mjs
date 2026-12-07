#!/usr/bin/env node
// Grants or revokes founder admin access to /admin/retailers.
//
//   npm run retail:admin -- billy@example.com            grant
//   npm run retail:admin -- billy@example.com --revoke   revoke
//
// Uses Application Default Credentials, or the Auth and Firestore emulators when
// FIREBASE_AUTH_EMULATOR_HOST and FIRESTORE_EMULATOR_HOST are set. The admin record is keyed
// by the Firebase Auth uid, so the user is created first when it doesn't exist yet.
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const args = process.argv.slice(2);
const revoke = args.includes("--revoke");
const email = args
  .find((arg) => !arg.startsWith("--"))
  ?.trim()
  .toLowerCase();

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run retail:admin -- <email> [--revoke]");
  process.exit(1);
}

const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || "berryfuse";
const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const app = initializeApp(emulator ? { projectId } : { credential: applicationDefault(), projectId });
const auth = getAuth(app);
const db = getFirestore(app);
const grantedBy = process.env.USER || "cli";

let user;
try {
  user = await auth.getUserByEmail(email);
} catch (error) {
  if (error?.code !== "auth/user-not-found") throw error;
  if (revoke) {
    console.log(`${email} has no account. Nothing to revoke.`);
    process.exit(0);
  }
  user = await auth.createUser({ email, emailVerified: false });
}

const ref = db.collection("retailAdmins").doc(user.uid);
if (revoke) {
  await ref.set({ active: false, revokedAt: new Date(), revokedBy: grantedBy }, { merge: true });
  await auth.revokeRefreshTokens(user.uid);
  console.log(`Revoked admin access for ${email} and signed out their sessions.`);
} else {
  await ref.set({ email, active: true, grantedAt: new Date(), grantedBy });
  console.log(
    `${email} is an admin (${emulator ? "emulator" : projectId}). Sign in at /retailers/sign-in?next=/admin/retailers`,
  );
}
