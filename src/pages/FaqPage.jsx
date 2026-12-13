import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const GROUPS = [
  {
    title: "Virtual try-on",
    items: [
      ["How does the virtual try-on work?", "You upload a photo of your feet (or capture one with your camera), pick any shoe and colour, and our AI model generates a photorealistic image of you wearing that shoe. It's a real AI generation that preserves your original photo — never a canned mock-up."],
      ["Is it a real-time AR overlay?", "No. Camera mode captures a photo which is processed by the same AI pipeline as uploads. We don't offer a live AR overlay on the camera feed — we'd rather be honest than fake it."],
      ["How long does a try-on take?", "Typically 15–60 seconds. The progress line tells you what the AI is doing at each stage."],
      ["Can I change the shoe or colour without re-uploading?", "Yes. Your original photo is kept for the session, so switching shoes or trying another colour reuses it instantly. The AI only re-renders the result."],
    ],
  },
  {
    title: "Photos & camera",
    items: [
      ["What makes a good try-on photo?", "A well-lit, close-up photo with your feet clearly visible — top-down or slightly angled works best. Avoid heavy shadows across the feet."],
      ["What file types can I upload?", "JPG, PNG or WEBP up to 10 MB. Captured camera frames are handled automatically."],
      ["Who can see my photos?", "Only you. Uploaded and generated images are stored privately, tied to your account, and every try-on session can be deleted — which removes the photo and the generated result."],
    ],
  },
  {
    title: "Sizing & AI results",
    items: [
      ["How do I pick the right size?", "Use our size guide on every product page — it maps US, UK and EU sizes to foot length in centimetres. Measure in the evening; between sizes, size up for sneakers and sports."],
      ["Are the AI previews accurate to the real product?", "The AI matches the product photo's design, colours and materials as closely as image models allow. Minor differences can occur — treat the preview as a faithful visualisation, not a photograph of the exact pair you'll receive."],
    ],
  },
  {
    title: "Orders & payments",
    items: [
      ["Is checkout real?", "This build runs a clearly-labelled test checkout: orders are recorded and statuses update, but no real money moves. A live payment gateway (Stripe or Razorpay) can be enabled with your own account keys."],
      ["How do coupons work?", "Enter a code in the cart — SOLE10 gives 10% off. Discounts are validated and applied server-side."],
      ["Can I cancel an order?", "Yes, while it's pending or confirmed, from the Orders page. Payment is refunded in test credit immediately."],
    ],
  },
  {
    title: "Returns & privacy",
    items: [
      ["What's the return policy?", "30 days, unworn, in original packaging. Free pickup on all orders."],
      ["What happens to my data?", "Photos, generated images and personal details are stored on your account only. Deleting a try-on session removes its images. We never sell data or train models on your photos."],
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Answers, honestly</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="faq-heading">Frequently asked questions</h1>
      {GROUPS.map((g) => (
        <section key={g.title} className="mt-10" data-testid={`faq-group-${g.title.toLowerCase().replace(/\s+/g, "-")}`}>
          <h2 className="font-display text-xl font-bold">{g.title}</h2>
          <Accordion type="single" collapsible className="mt-3">
            {g.items.map(([q, a], i) => (
              <AccordionItem key={i} value={`${g.title}-${i}`}>
                <AccordionTrigger className="text-left text-sm sm:text-base" data-testid={`faq-q-${g.title.toLowerCase().replace(/\s+/g, "-")}-${i}`}>{q}</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </div>
  );
}
