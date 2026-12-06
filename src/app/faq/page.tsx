import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.faq);

const questions = [
  {
    q: "What is Berry Fuse?",
    a: "Berry Fuse is a sparkling drink that pairs a berry with a second flavor. Six pairings are in development.",
  },
  {
    q: "Can I buy it?",
    a: "Not yet. This site has no checkout and does not take payment.",
  },
  {
    q: "Are the recipes final?",
    a: "No. Final ingredients and packaging may change before launch.",
  },
  {
    q: "How do I hear about the launch?",
    a: "Use Notify me at launch on the homepage. Your address is stored for launch updates. Each note will include a way to unsubscribe.",
  },
  {
    q: "What happens when I share my picks?",
    a: "You can choose one to six cans. Submitting stores those flavor preferences. An email is stored only if you join the waitlist. It does not reserve a product or send a message.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-6">
      <h1>FAQ</h1>
      <div className="mt-8 grid gap-8">
        {questions.map((item) => (
          <section key={item.q}>
            <h2 className="text-[clamp(28px,3vw,40px)]">{item.q}</h2>
            <p className="mt-3">{item.a}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
