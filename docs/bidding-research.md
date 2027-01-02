# Bidding: what others do, and what SWABHIMAAN should do

Researched 2 January 2027. "Read" means the page was read; "summary only" means the reading tool summarised it and the wording was not checked.

## What the others do

| App | Who chooses quantity and rate | What bidders see | How a winner is chosen | Notes |
|---|---|---|---|---|
| e-NAM (government mandi) | Traders bid a rate on a whole lot | Live bids | Highest wins; in most states the farmer can decline | About 2.8 bids per lot in 2025-26 ([BigHaat](https://www.bighaat.com/kisan-vedika/blogs/e-nam-explained-how-farmers-sell-online-latest-figures-enam-2-0), [Wikipedia](https://en.wikipedia.org/wiki/E-NAM)) |
| Agribazaar (summary only) | Any quantity up to the auctioned quantity, own rate | Not each other's bids; may see the best one | Price, then quantity, then time; seller may reject | Bids can be raised, not withdrawn ([terms](https://m.agribazaar.com/terms-of-use.html)) |
| eBay Best Offer | Buyer names a price | Seller's limits are hidden | Seller accepts, counters, declines or lets it expire | Stock stays on sale until paid; each accepted offer reduces stock ([help](https://www.ebay.com/help/selling/listings/selling-buy-now/adding-best-offer-listing?id=4144), [multi-quantity](https://www.developer.ebay.com/api-docs/user-guides/static/trading-user-guide/best-offers-counter-multi.html)) |
| Multi-unit auctions (theory) | Units wanted and unit price | Often sealed | Highest price served first; pay-as-bid or one common price | [Overview](https://en.wikipedia.org/wiki/Multiunit_auction) |

Not covered: DeHaat, Ninjacart and Arya. The searches found no public description of their bidding.

## Custom amount or fixed amount

Keep custom quantity and custom rate. Buyers of produce need different amounts, and the app already enforces a minimum (50 kg or 5 boxes), the stock limit and whole rupees.

## Ranking

1. Rate per unit, highest first.
2. At the same rate, the offer that arrived first.

Quantity does not change the rank. It changes what the grower earns, so the grower also sees a **best mix**: the set of whole offers that earns the most without selling more than the stock.

Example with 1,000 kg: A offers ₹30 for 600 kg, B ₹29 for 500 kg, C ₹28 for 500 kg. Taking the highest rate first sells only A (₹18,000). B and C together sell everything for ₹28,500.

Offers are accepted in full. Partial acceptance would be a counteroffer for a smaller quantity, which the buyer must agree to. The server cannot counter a quantity today.

## Race conditions

Today the server is one Node process that handles a bid in one synchronous step, so two requests cannot interleave. This stops being true with more than one server or a database.

| Case | Rule |
|---|---|
| Two accepts for the same stock | In one database transaction, lock the listing row (`SELECT ... FOR UPDATE`), check remaining stock, then accept ([example](https://encore.dev/articles/marketplace-auction-bidding-backend)) |
| Accept while the buyer withdraws, or as it expires | Update only `WHERE status = 'pending' AND expires_at > now()`; if no row changes, show "This offer is no longer open" |
| Double tap or retry | Idempotency key per send. The server supports it; check the app always sends it |
| The rank shown is stale | The server returns the real rank when the offer is saved |
| Two offers at the same rate | Server receive time decides |

## One rule to change: when stock is held

The server **holds stock as soon as an offer is placed** (`reservedStockKg` in `server/store.mjs`). One offer for the whole lot therefore blocks every other buyer for 12 hours, so buyers cannot compete and the grower cannot choose.

Recommended: hold stock only when the grower **accepts**. Offers can then add up to more than the stock, the best mix has real choices to make, and offers that no longer fit are closed with a message. Not changed yet: it alters how selling works and needs a yes.

## Open or hidden rates

The buyer screen now shows the top three rates, without names. This helps buyers reach a winning rate quickly. The cost is that buyers may bid only one rupee above the last one. The alternative is to show a buyer only their own rank, as Agribazaar largely does.

## Screen changes

Done:
- Buyer: top three offers on the lot, a one-tap "Use ₹X to lead", and the rank in the offer summary.
- Grower: lots with two or more open offers show them ranked, with the total of each and the best mix.

After the stock rule changes: accept the best mix in one step, and tell buyers who no longer fit.
