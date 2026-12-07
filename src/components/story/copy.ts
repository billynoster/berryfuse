/** Approved Our Story copy. Edit here; do not paraphrase in the sections. */

export const storyCopy = {
  hero: {
    eyebrow: "OUR STORY",
    lines: ["A simple idea.", "A whole lot of flavor."],
    body: [
      "Berry Fuse™ started with a simple question. What if we could create a sparkling drink with real berry juice, thoughtfully paired flavors and ingredients we genuinely feel good about sharing with our families?",
      "That question became the beginning of Berry Fuse.",
    ],
  },
  founder: {
    eyebrow: "A NOTE FROM OUR FOUNDER",
    headline: "Why I started Berry Fuse.",
    body: [
      "Hi, I'm Billy, the founder of Berry Fuse.",
      "I started Berry Fuse because I wanted to create a beverage that I would personally love drinking. Something refreshing, full of flavor and made with ingredients I could feel good about enjoying every day and sharing with my family and friends.",
      "I believe that great flavor can come from simple ingredients. Real berries, carefully selected fruit, purified carbonated water and a little creativity in how those flavors come together.",
      "As a product designer, I've spent much of my career thinking about how to make things simpler, more thoughtful and more enjoyable. I wanted to bring that same philosophy to creating a beverage.",
      "From the ingredients we select to the way we design our cans, every detail matters to me.",
      "Berry Fuse was born here in Middle Tennessee, with the goal of creating a locally made beverage that people everywhere can enjoy.",
      "My hope is that when you reach for a Berry Fuse, you'll enjoy it just as much as I've enjoyed bringing this idea to life.",
      "Thank you for being part of the journey.",
    ],
    sign: ["Billy No", "Founder, Berry Fuse™", "Nashville, Tennessee"],
  },
  principles: {
    eyebrow: "WHAT MATTERS TO US",
    headline: "Good things come together.",
    support: "We're building Berry Fuse around a handful of simple principles.",
    items: [
      {
        title: "Real berry juice",
        body: "Every flavor starts with a berry. We're developing our beverages using real berry juice to capture the distinctive character of the fruit.",
        icon: "berry",
        accent: "blush",
      },
      {
        title: "Simple ingredients",
        body: "We believe you should be able to recognize what's in your drink. Our goal is to keep every ingredient list short, transparent and purposeful.",
        icon: "leaf",
        accent: "sky",
      },
      {
        title: "Quality comes first",
        body: "From selecting high-quality organic ingredients to finding the right balance of sweetness and carbonation, we're taking the time to get each flavor right.",
        icon: "seal",
        accent: "gold",
      },
      {
        title: "Purified water. Plenty of sparkle.",
        body: "Purified carbonated water is the foundation we're building our recipes around, allowing our fruit pairings to shine.",
        icon: "water",
        accent: "ivory",
      },
      {
        title: "Thoughtfully sweetened",
        body: "We're developing our recipes to bring out the natural sweetness of fruit while keeping added sugar to a minimum.",
        icon: "citrus",
        accent: "peach",
      },
      {
        title: "Rooted in Tennessee",
        body: "Berry Fuse was born in Middle Tennessee. We're proud of our roots and are working toward producing our beverages locally.",
        icon: "hills",
        accent: "mauve",
      },
    ],
  },
  pairing: {
    eyebrow: "THE IDEA BEHIND THE FUSE",
    headline: "The art of pairing.",
    body: [
      "A blackberry and a squeeze of lime. A strawberry and a touch of hibiscus. A blueberry and a splash of lemon.",
      "Sometimes, the most enjoyable flavors are the ones you discover together.",
      "That's the idea behind the Fuse in Berry Fuse. Every can brings two complementary flavors together to create something wonderfully refreshing.",
    ],
    cta: "Explore our flavors",
    href: "/flavors",
    cans: ["blackberry-lime", "strawberry-hibiscus", "blueberry-lemon"],
  },
  design: {
    eyebrow: "BEHIND THE DESIGN",
    lines: ["A little nostalgia.", "A fresh perspective."],
    body: [
      "Our love for simplicity extends beyond what's inside the can.",
      "Inspired by the playful typography, expressive shapes and warm colors of the 1970s, Berry Fuse brings a little nostalgia to the modern beverage aisle.",
      "We wanted to create something that feels both familiar and entirely its own.",
    ],
    statement: ["Inspired by 1973.", "Created for today."],
    cans: ["raspberry-peach", "black-cherry-raspberry"],
  },
  tennessee: {
    lines: ["Born in Tennessee.", "Made with purpose."],
    body: [
      "Middle Tennessee is home to Berry Fuse. It's where the idea began and where we're working to bring it to life.",
      "Building relationships with local partners and producing our beverages close to home are important parts of our vision.",
      "We're excited to share a little of Tennessee with you, wherever you call home.",
    ],
  },
  closing: {
    eyebrow: "THE NEXT CHAPTER",
    headline: "Be part of our story.",
    body: [
      "We're just getting started, and we'd love for you to be part of what comes next.",
      "Explore our six sparkling flavor pairings, tell us which ones you'd love to try and join our launch list.",
      "Your picks will help shape our first production run.",
    ],
    primary: { label: "Build your six", href: "/build" },
    secondary: { label: "Notify me at launch", href: "/#launch" },
    statement: "Where flavors fuse.",
  },
} as const;
