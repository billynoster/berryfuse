# Berry Fuse

Pre-launch site for Berry Fuse sparkling. Commerce is behind `commerceEnabled` in `src/config/features.ts` and that flag is off. The public site has no bag, prices, or checkout. Public pages are eligible for search. Submit https://berryfuse.com/sitemap.xml in Google Search Console.

## Setup

```bash
npm install
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

Open http://localhost:3000. `npm run dev` starts the development server.

## What you can do

- Browse six flavors at `/flavors`. `/shop` redirects there.
- Open a flavor and add it to Build your six. An existing selection asks before it is replaced.
- Choose one to six cans on `/build`, including repeats. Share stays disabled until there is at least one can.
- Read the story, FAQ, contact, and privacy pages.
- Read `/retailers` and send a retail partnership inquiry. `/retail` redirects there.

An unfinished selection stays in this browser under `berry-fuse-picks-v1`. Submitting picks POSTs to `/api/picks` and stores one Firestore document per submission in `preferenceSubmissions`. Joining the waitlist POSTs to `/api/launch` and stores one document per address in `launchSignups`. The contact form still explains that nothing is saved. Retail inquiries are saved; see Retail partnerships below.

## Configuration

`src/config/features.ts` holds `commerceEnabled`, the launch list, and the contact inbox. Commerce and the contact inbox stay off. Retail settings are environment variables listed in `.env.example`. The launch list and flavor preference submissions are stored by Cloud Run in Firestore with Application Default Credentials. Do not commit a service account key.

Merchant fields live in `src/config/commerce.ts`. Leave `priceCents`, `size`, `inventory`, and `priceId` null until they are real. There is no checkout key. Currency defaults to `USD`. `packSize` is `6`.

When `commerceEnabled` is turned on, the bag, product purchase, pack builder, and review pages render again. The cart stays in `berry-fuse-cart-v1`. `src/lib/commerce-server.ts` still refuses every order.

Colors and flavor names come from `src/data/tokens.json`. Asset gaps are listed in `ASSET-MANIFEST.md`.

## Identity

`public/brand/H2.svg` is the only header and footer logo. `public/brand/Swirl.svg` is the favicon and the small decoration. F1, S5, and F5 are not used in the interface.

## Still needed before launch

- A daylight story still, a six-pack carrier, and an Open Graph image. Transparent cans and the three campaign heroes are already in `public/`
- Sending launch notes (the address is stored; this site does not send launch mail)
- Final formulas and label copy
- Sellable SKUs, can size, inventory, prices, and price IDs
- Fulfillment, tax, shipping, policies, and a checkout provider

Do not publish this site or turn on payments before those are in place.

## Launch signups

`POST /api/launch` checks the address, stores it in lowercase, and writes the `launchSignups` collection in the default Firestore database (project `berryfuse`, region `us-central1`). The document id is the address. A repeat submit is success and does not create a second document. Fields are `email`, `createdAt` (server time), and `source` (`site-form`).

The form says the address was saved only after that write succeeds. If the write fails, it says nothing was saved. No mail is sent.

Cloud Run uses the runtime service account. There is no Firebase client config in this repo. `firestore.rules` denies every client read and write. Those rules are committed here and are not applied until they are published in the Firebase console or with `firebase deploy --only firestore:rules`. If a signup fails in production, grant the Cloud Run runtime service account the Cloud Datastore User role on project `berryfuse`.

A local write needs Application Default Credentials on that machine, for example `GOOGLE_APPLICATION_CREDENTIALS` pointing at a key file that stays outside git. Do not invent a key and do not paste one into the repo.

## Retail partnerships

`/retailers` is public on both `https://berryfuse.com` and `https://www.berryfuse.com`. Its inquiry form POSTs to `/api/retailers/inquiries` on the same host and writes `retailInquiries` with the Admin SDK. Those two origins are accepted together; a post from any other host is rejected. Saving an inquiry does not require any `RETAIL_*` variable. A receipt goes to the retailer and an alert to `RETAIL_FOUNDER_EMAIL` through `notificationJobs` only when email is configured (`RETAIL_EMAIL_TRANSPORT=resend`, `RETAIL_EMAIL_FROM`, `RESEND_API_KEY`, and `RETAIL_FOUNDER_EMAIL`). The inquiry is saved even when mail fails; failed mail shows up in admin under Notifications. Marketing consent is a separate, unchecked box and is stored with its evidence.

Sign-in, the partner portal (`/retailers/dashboard` and the pages beside it) and founder admin (`/admin/retailers`) return 404 until `RETAIL_PORTAL_ENABLED=true` and the origin, Firebase Auth, email and founder address are all configured. Partners join by invitation only and sign in with a Firebase Auth email link. Every read and write goes through server routes; `firestore.rules` and `storage.rules` deny all client access.

Local run with emulators (needs `firebase-tools` and Java):

```bash
firebase emulators:start --only auth,firestore
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
  RETAIL_PORTAL_ENABLED=true RETAIL_EMAIL_TRANSPORT=outbox RETAIL_EMAIL_FROM="Berry Fuse <hello@berryfuse.test>" \
  RETAIL_FOUNDER_EMAIL=founder@berryfuse.test npm run dev
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run retail:admin -- founder@berryfuse.test
```

Emails land in the `retailDevOutbox` collection in the emulator UI; nothing is sent. Grant or revoke a production admin with `npm run retail:admin -- <email> [--revoke]` using Application Default Credentials. Indexes and TTL policies are in `firestore.indexes.json`; deploy them with `firebase deploy --only firestore:indexes,firestore:rules,storage`.
