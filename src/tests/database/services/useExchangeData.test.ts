import { beforeEach, describe, expect, it } from "vitest";

import { exchangesStore } from "@/database/stores";
import { useExchangeData } from "@/database/services/useExchangeData";

// Types & Interfaces
import type { Exchange } from "@prunplanner/engine/schemas";

// test data
import exchanges from "@prunplanner/test-data/api_data_exchanges.json";

describe("useExchangeData", () => {
	beforeEach(async () => {
		// @ts-expect-error
		await exchangesStore.setMany(exchanges);
		// the fixture predates CI2 and NC2: CL gets an NC2 row, CI2 stays missing
		const cl = exchanges.find((e) => e.ticker_id === "CL.NC1")!;
		await exchangesStore.setMany([
			{
				...cl,
				exchange_code: "NC2",
				ticker_id: "CL.NC2",
				vwap_7d: 1e6,
			} as unknown as Exchange,
		]);
	});

	describe("getExchangeTicker", () => {
		it("getExchangeTicker: fail", async () => {
			const { getExchangeTicker } = useExchangeData();

			await expect(() => getExchangeTicker("foo")).rejects.toThrowError();
		});

		it("getExchangeTicker: valid", async () => {
			const { getExchangeTicker } = useExchangeData();

			const result = await getExchangeTicker("RAT.AI1");
			expect(result).toBeDefined();
			expect(result.ticker_id).toBe("RAT.AI1");
		});
	});

	it("getExchangeTickerLoaded", async () => {
		const { preload, getExchangeTickerLoaded } = useExchangeData();
		await preload(true);

		expect(getExchangeTickerLoaded("RAT.AI1").ticker_id).toBe("RAT.AI1");
		expect(() => getExchangeTickerLoaded("foo")).toThrowError("not found");
	});

	describe("getMaterialExchangeOverview", () => {
		it("valid overview result", async () => {
			const { getMaterialExchangeOverview } = useExchangeData();

			const result = await getMaterialExchangeOverview("CL");

			expect(result.vwap_daily).toBeDefined();
			expect(result.vwap_7d).toBeDefined();
			expect(result.vwap_30d).toBeDefined();
			expect(result.sum_traded_7d).toBeDefined();
			expect(result.sum_traded_30d).toBeDefined();
			expect(result.calendar_date).toBeDefined();
			expect(result.exchange_status).toBeDefined();
		});

		it("shows CI2 and NC2, but Universe's health stays on its four", async () => {
			const { getMaterialExchangeOverview } = useExchangeData();

			const result = await getMaterialExchangeOverview("CL");

			// no CI2 row (a copy from before the backend served it): untraded
			expect(result.exchange_status.CI2).toBe("INACTIVE");
			expect(result.vwap_7d.CI2).toBe(0);
			expect(result.ask.CI2).toBe(0);
			expect(result.vwap_7d.NC2).toBe(1e6);
			// a far-off NC2 price would blow up the price cohesion if counted
			const four = (["AI1", "CI1", "IC1", "NC1"] as const).map(
				(c) => result.vwap_7d[c]
			);
			const mean = four.reduce((a, b) => a + b, 0) / 4;
			const sd = Math.sqrt(
				four.map((v) => (v - mean) ** 2).reduce((a, b) => a + b, 0) / 4
			);
			expect(result.systemic_health.priceCohesion).toBeCloseTo(
				(sd / mean) * 100
			);
			expect(result.supply.UNIVERSE).toBe(
				(["AI1", "CI1", "IC1", "NC1"] as const).reduce(
					(a, c) => a + result.supply[c],
					0
				)
			);
		});

		it("rejects instead of returning a half-filled overview", async () => {
			const { getMaterialExchangeOverview } = useExchangeData();

			await expect(getMaterialExchangeOverview("foo")).rejects.toThrow(
				"not found"
			);
		});
	});
});
