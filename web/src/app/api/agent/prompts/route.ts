import { page } from '@/lib/chain'

/** Free catalog for agents: what is for sale and what each costs. Prompt text is never included. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin
  const items = await page(0, 30)
  return Response.json({
    marketplace: 'LumenPrompt',
    network: 'stellar-testnet',
    howToBuy: `GET ${origin}/api/agent/prompts/{id} answers 402 Payment Required with what to pay. See ${origin}/agents.`,
    prompts: items
      .filter((p) => p.listed)
      .map((p) => ({
        id: p.id,
        title: p.title,
        price: p.price,
        currency: p.currency,
        creator: p.creator,
        remixOf: p.parent,
        sales: p.sales,
        // Proven in zero knowledge at mint and checked by the contract: a buyer can rely on these.
        proven: { words: p.words, length: p.length, commitment: p.commitment },
        image: `${origin}/api/img/${p.id}`,
        url: `${origin}/api/agent/prompts/${p.id}`,
      })),
  })
}
