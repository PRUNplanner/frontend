Every profit, cost and payback in PRUNplanner depends on the prices you choose. In about 15 minutes this guide walks you through your [[exchange-preference|exchange preference]]. By the end you'll have:

- a home exchange and a price basis for all your planets,
- separate buy and sell rules, if you buy and sell on different exchanges,
- exceptions for single planets, and [[fixed-price|fixed prices]] for what you make yourself,
- an Overview of every price your plans use and the rule behind it.

It's for anyone who wants their plans to match how they really trade. You need an account. The pages linked at the end of each step go deeper.

## 1. Open your exchange preference {#step-1}

Open [Exchanges](/exchanges). It shows one preference at a time, and **Switch Preference** picks another. Below the select you see which [[empire|empires]] use it.

![Exchanges: Switch Preference and the empires that use it on the left, the Overview of the prices your plans use on the right](/images/help/guides/cx-prices-overview.webp)

A new account has "My Exchange Preference", which "My Empire" uses, set to **Universe · VWAP 30D**. A [[plan]] has no prices of its own. It uses the preference of the empire it calculates with. Each empire uses one preference, and several empires can share one. To give an empire another preference, pick it in column CX of **Empire Configuration** in [Management](/manage).

Read more: [Exchange preferences](/help/exchanges#exchange-preferences), [Management](/help/management#cx-configuration).

## 2. Set your home exchange with a preset {#step-2}

1. Open **All planets** in the list on the left. Its rules apply to every planet that doesn't have its own.
2. In the **Exchange price** box, pick your home exchange: AI1, CI1, IC1, NC1, CI2 or NC2. CI2 and NC2 trade far less, so many materials have no price there.
3. Click a preset:
   - **Average · VWAP 30D** buys and sells at the 30-day [[vwap|VWAP]] of that exchange, a steady average of what was traded. [Your first base](/help/guide_first_base#step-2) works through a VWAP example.
   - **Trade now · buy Ask, sell Bid** buys at the cheapest offer and sells to the highest buyer right now. That's the price of trading at once.

![All planets on Exchanges: the Exchange price box with the presets, and the Fixed prices table below](/images/help/guides/cx-prices-rule.webp)

The box tells you which exchange the presets work on ("Presets on NC1:").

More: [Presets](/help/exchanges#presets).

## 3. Choose buy, sell or both, and the price basis {#step-3}

In the **Exchange price** box:

- **Same for buy and sell** uses one exchange and basis for both sides.
- **Separate buy and sell** gives each side its own exchange and basis, for example buy on CI1 and sell on NC1. A side left **Not set** falls through to the next rule, down to Universe · VWAP 30D.

| Basis             | Use it when                                                |
| ----------------- | ---------------------------------------------------------- |
| VWAP 7D, VWAP 30D | You want a steady average. 7D follows recent moves faster. |
| Ask               | You buy at once, from the cheapest offer.                  |
| Bid               | You sell at once, to the highest buyer.                    |

[[Universe]] only has the two VWAPs.

> [!warning]
> When the chosen exchange has no price for a material (nobody offers it, nobody bids, or for VWAP no trade there in the last 30 days), it counts as 0 ȼ. PRUNplanner doesn't fall back to another exchange. The page shows such prices in amber and lists them in its notes.
>
> Without a trade in the last 7 days, VWAP 7D uses the price of the last day within those 30 days that the material was traded. If an amber material is one your plans buy or sell, you can set a planet rule on another exchange for the planet that uses it (step 4) or give it a fixed price (step 5).

Details: [Price basis](/help/exchanges#price-basis-vwap-ask-and-bid), [Buy, sell or both](/help/exchanges#buy-sell-or-both).

## 4. Add exceptions for single planets {#step-4}

If one base sells somewhere else, say because it's closer to another exchange, give its planet its own rule.

1. Open the planet in the list (under **Using all-planets rules**).
2. In its **Exchange price** box, switch from **Use all-planets rule** to **Same for buy and sell** or **Separate buy and sell**, and set the rule.

The planet then moves to **Planets with their own rules**. Its rule beats the all-planets rule, with one exception: all-planets fixed prices still win. The prices list below the rules shows what that planet's plans buy and sell, and at which price.

Read more: [Planet exceptions](/help/exchanges#planet-exceptions), [How a price is found](/help/exchanges#how-a-price-is-found).

## 5. Fix prices for what you make yourself {#step-5}

A material you make in one base and use in another shouldn't cost the market price. It costs what you pay to make it, your [[cogm|COGM]].

- In a plan, open **COGM** on the order that makes the material and click **Use as buy price on all planets** (offered while the material has no fixed price), then **Save changes**. This sets a fixed buy price at _that plan's_ COGM for every planet of the preference.
- Or, on **All planets** in Exchanges, add the material to **Fixed prices** with **Add material** and type a price. For materials your plans make, the **COGM in your plans** column shows the lowest COGM, and **Use** copies it into the buy price.

Leave a side empty to keep the exchange price for it.

> [!tip]
> Keep fixed prices in step with your production. The Overview notes when a fixed buy price is more than 2 % off the lowest COGM, and the COGM dialog offers to update it.
>
> As an example, say your lowest COGM for RAT is 95 ȼ and its fixed buy price is 100 ȼ. That's 5 ÷ 95 ≈ 5.3 % off, so the Overview notes it. At 96 ȼ it'd be 1 ÷ 95 ≈ 1.1 % off, and there's no note.

More: [Fixed prices and COGM](/help/exchanges#fixed-prices-and-cogm), [Using COGM as a buy price](/help/plan_tools#cogm-buy-price).

## 6. Save and check the result {#step-6}

1. Press **Save changes** in the bar at the bottom. Your plans only use the new rules once you save.
2. Open the **Overview**. It lists every material your plans buy or sell, its price and the rule behind it. Read the notes on top first, where warnings come first.
3. Open a plan. **Prices** under **Empire & prices** names the preference. Then open **Plan check**: **Market check** checks each material on the exchange your preference uses, and **At real prices** shows the profit at today's ask and bid.

You're done when the materials you trade show no amber 0 ȼ prices and the profit at real prices is one you can live with.

Details: [Overview](/help/exchanges#overview), [Plan check](/help/plan_check#market-check).

## Next {#next}

- [From a chain to bases](/help/guide_chain_to_bases): plan a whole chain at these prices.
- [Grow to an empire](/help/guide_empire): check all your bases together.
