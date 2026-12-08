import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { handleAdminAction } from "@/lib/retail/admin";
import { sanitizeRetailEvent } from "@/lib/retail/analytics";
import { handleInvitationContinue, handleRequestLink } from "@/lib/retail/auth";
import { portalReadiness, readRetailConfig } from "@/lib/retail/config";
import { handleInquiry } from "@/lib/retail/inquiries";
import { handlePortalAction } from "@/lib/retail/portal";
import { admin, grantAdmin, onboardPartner, signIn } from "@/lib/retail/test-flows";
import { createTestDeps, inquiryPayload, post } from "@/lib/retail/test-support";
import { COLLECTIONS } from "@/lib/retail/types";
import { footerNav, isPortalPath, primaryNav, retailerSignIn } from "@/lib/nav";
import { indexablePaths, isPrivatePath, sitemapEntries } from "@/lib/seo";

const read = (path: string) => readFileSync(path, "utf8");

describe("Scenario 6 — consumer experience and existing admin access are preserved", () => {
  it("keeps the consumer navigation, launch CTA and homepage waitlist", () => {
    expect(primaryNav.map((item) => item.href)).toEqual(["/flavors", "/build", "/story", "/retailers"]);
    expect(footerNav.map((item) => item.href)).toEqual([
      "/flavors",
      "/build",
      "/story",
      "/retailers",
      "/faq",
      "/contact",
      "/privacy",
    ]);
    expect(retailerSignIn.href).toBe("/retailers/sign-in");

    const header = read("src/components/header.tsx");
    expect(header).toContain('href="/#launch"');
    expect(header).toContain("Notify me at launch");
    const home = read("src/app/page.tsx");
    expect(home).toContain('id="launch"');
    expect(home).toContain("<HonestForm");
    expect(home.indexOf('id="launch"')).toBeLessThan(home.indexOf("<RetailTeaser"));
  });

  it("keeps waitlist, picks, sharing, flavors, builder and story routes on their original handlers", () => {
    for (const path of [
      "src/app/api/launch/route.ts",
      "src/app/api/picks/route.ts",
      "src/app/flavors/page.tsx",
      "src/app/flavors/[slug]/page.tsx",
      "src/app/build/page.tsx",
      "src/app/story/page.tsx",
      "src/components/picks-modal.tsx",
    ]) {
      expect(existsSync(path), path).toBe(true);
      expect(read(path), path).not.toMatch(/@\/lib\/retail|components\/retailers/);
    }
    expect(read("src/app/api/launch/route.ts")).toContain("handleLaunchSignup(request, firestoreLaunchSignupStore())");
  });

  it("renders the public header and footer everywhere except the portal and admin", () => {
    for (const path of [
      "/",
      "/flavors",
      "/flavors/blackberry-lime",
      "/build",
      "/story",
      "/faq",
      "/contact",
      "/privacy",
      "/bag",
      "/review",
      "/retailers",
      "/retailers/sign-in",
      "/retailers/accept",
    ]) {
      expect(isPortalPath(path), path).toBe(false);
    }
    for (const path of [
      "/admin/retailers",
      "/retailers/dashboard",
      "/retailers/samples/new",
      "/retailers/onboarding",
    ]) {
      expect(isPortalPath(path), path).toBe(true);
    }
    expect(read("src/app/layout.tsx")).toMatch(/<PublicChrome>[\s\S]*<Header \/>[\s\S]*<\/PublicChrome>/);
  });

  it("keeps consumer-facing retail pieces client-safe", () => {
    for (const path of ["src/components/retailers/retail-teaser.tsx", "src/components/retailers/partner-link.tsx"]) {
      expect(read(path)).not.toMatch(/firebase-admin|server-deps|firestore-db|next\/headers/);
    }
  });

  it("redirects old retail links and marks private areas noindex", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toEqual(
      expect.arrayContaining([
        { source: "/retail", destination: "/retailers", permanent: true },
        { source: "/retail/:path*", destination: "/retailers", permanent: true },
        { source: "/shop", destination: "/flavors", permanent: false },
      ]),
    );
    const headers = await nextConfig.headers!();
    for (const source of ["/admin/:path*", "/retailers/:path+"]) {
      const rule = headers.find((item) => item.source === source);
      expect(rule?.headers).toEqual(
        expect.arrayContaining([
          { key: "X-Robots-Tag", value: "noindex" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ]),
      );
    }
    expect(headers.find((item) => item.source === "/story")).toBeDefined();
  });

  it("lists every consumer page and /retailers in the sitemap, and nothing private", () => {
    const urls = sitemapEntries().map((entry) => new URL(entry.url).pathname);
    expect(urls).toEqual(expect.arrayContaining(["/", "/flavors", "/build", "/story", "/retailers"]));
    expect(urls.filter((path) => path.startsWith("/flavors/"))).toHaveLength(6);
    expect(
      urls.some((path) => path.startsWith("/retail/") || path.startsWith("/retailers/") || path.startsWith("/admin")),
    ).toBe(false);
    expect(indexablePaths().every((path) => !isPrivatePath(path))).toBe(true);
  });

  it("never sends personal data in retail analytics events", () => {
    const event = sanitizeRetailEvent("retail_form_submit_failure", {
      reason: "validation",
      email: "owner@example.com",
      businessName: "Hillside",
      notes: "call me",
      cta: "javascript:alert(1)",
      count: 99,
    });
    expect(event).toEqual({ name: "retail_form_submit_failure", props: { reason: "validation" } });
    expect(sanitizeRetailEvent("retail_form_start", { count: 3, source: "retailers" })?.props).toEqual({
      count: 3,
      source: "retailers",
    });
    expect(sanitizeRetailEvent("purchase", {})).toBeNull();
  });

  it("keeps founder admin access for active admins only", async () => {
    const deps = createTestDeps();
    const uid = await grantAdmin(deps, "billy@berryfuse.test");
    const { jar } = await signIn(deps, "billy@berryfuse.test");
    expect((await admin(deps, jar, "jobs.run", {})).status).toBe(200);

    const partner = await onboardPartner(deps, jar, "owner@hillside.example", "Hillside Market");
    expect((await admin(deps, partner.jar, "jobs.run", {})).status).toBe(404);

    await deps.db.set(COLLECTIONS.admins, uid, {
      email: "billy@berryfuse.test",
      active: false,
      grantedAt: deps.now(),
      grantedBy: "test",
    });
    expect((await admin(deps, jar, "jobs.run", {})).status).toBe(404);
  });
});

describe("Private retailer features stay closed until configured", () => {
  it("hides sign-in, invitations, portal and admin when the portal flag is off, and sends nothing", async () => {
    const deps = createTestDeps({ RETAIL_PORTAL_ENABLED: "false" });
    const requests = [
      handleRequestLink(post("/api/retailers/auth/request-link", { email: "owner@hillside.example" }), deps),
      handleInvitationContinue(post("/api/retailers/invitations/continue", { token: "a".repeat(43) }), deps),
      handlePortalAction(post("/api/retailers/portal/support.create", {}), deps, "support.create"),
      handleAdminAction(post("/api/admin/retailers/jobs.run", {}), deps, "jobs.run"),
    ];
    for (const response of await Promise.all(requests)) expect(response.status).toBe(404);
    expect(deps.mailer.sent).toHaveLength(0);
  });

  it("evaluates gating per request instead of baking a closed portal into the build", () => {
    const deps = read("src/lib/retail/server-deps.ts");
    expect(deps.match(/await connection\(\);\n\s+const deps = await getRetailDeps\(\);/g)).toHaveLength(2);
  });

  it("still saves public inquiries while the portal is closed", async () => {
    const deps = createTestDeps({ RETAIL_PORTAL_ENABLED: "false" });
    const response = await handleInquiry(post("/api/retailers/inquiries", inquiryPayload()), deps);
    expect(response.status).toBe(200);
    expect(deps.db.all(COLLECTIONS.inquiries)).toHaveLength(1);
  });

  it("fails closed in production without real credentials", () => {
    const config = readRetailConfig({
      NODE_ENV: "production",
      RETAIL_PORTAL_ENABLED: "true",
      RETAIL_EMAIL_TRANSPORT: "memory",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
    } as NodeJS.ProcessEnv);
    expect(config.production).toBe(true);
    expect(config.emailTransport).toBe("none");
    expect(config.authEmulatorHost).toBeNull();
    expect(config.appOrigin).toBe("https://berryfuse.com");
    expect(config.allowedOrigins).toEqual(["https://berryfuse.com", "https://www.berryfuse.com"]);
    expect(portalReadiness(config).ready).toBe(false);
    const local = readRetailConfig({ NODE_ENV: "development" } as NodeJS.ProcessEnv);
    expect(local.allowedOrigins).toEqual(["http://localhost:3000"]);
  });
});
