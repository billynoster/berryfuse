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
- Read the story, FAQ, contact, retail, and privacy pages.

An unfinished selection stays in this browser under `berry-fuse-picks-v1`. Submitting picks POSTs to `/api/picks` and stores one Firestore document per submission in `preferenceSubmissions`. Joining the waitlist POSTs to `/api/launch` and stores one document per address in `launchSignups`. Contact and retail forms still explain that nothing is saved.

## Configuration

`src/config/features.ts` holds `commerceEnabled`, the launch list, and the contact and retail inboxes. Commerce and the contact and retail inboxes stay off. The launch list and flavor preference submissions are stored by Cloud Run in Firestore with Application Default Credentials. Do not commit a service account key.

Merchant fields live in `src/config/commerce.ts`. Leave `priceCents`, `size`, `inventory`, and `priceId` null until they are real. There is no checkout key. Currency defaults to `USD`. `packSize` is `6`.

When `commerceEnabled` is turned on, the bag, product purchase, pack builder, and review pages render again. The cart stays in `berry-fuse-cart-v1`. `src/lib/commerce-server.ts` still refuses every order.

Colors and flavor names come from `src/data/tokens.json`. Asset gaps are listed in `ASSET-MANIFEST.md`.

## Identity

`public/brand/H2.svg` is the only header and footer logo. `public/brand/Swirl.svg` is the favicon and the small decoration. F1, S5, and F5 are not used in the interface.

## Still needed before launch

- A daylight story still, a six-pack carrier, and an Open Graph image. Transparent cans and the three campaign heroes are already in `public/`
- Sending launch notes (the address is stored; this site does not send mail) and a retailer inbox
- Final formulas and label copy
- Sellable SKUs, can size, inventory, prices, and price IDs
- Fulfillment, tax, shipping, policies, and a checkout provider

Do not publish this site or turn on payments before those are in place.

## Launch signups

`POST /api/launch` checks the address, stores it in lowercase, and writes the `launchSignups` collection in the default Firestore database (project `berryfuse`, region `us-central1`). The document id is the address. A repeat submit is success and does not create a second document. Fields are `email`, `createdAt` (server time), and `source` (`site-form`).

The form says the address was saved only after that write succeeds. If the write fails, it says nothing was saved. No mail is sent.

Cloud Run uses the runtime service account. There is no Firebase client config in this repo. `firestore.rules` denies every client read and write. Those rules are committed here and are not applied until they are published in the Firebase console or with `firebase deploy --only firestore:rules`. If a signup fails in production, grant the Cloud Run runtime service account the Cloud Datastore User role on project `berryfuse`.

A local write needs Application Default Credentials on that machine, for example `GOOGLE_APPLICATION_CREDENTIALS` pointing at a key file that stays outside git. Do not invent a key and do not paste one into the repo.
