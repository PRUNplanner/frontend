import { describe, it, expect } from "vitest";
import { CXDataExchangeOptionSchema } from "../../src/schemas/cxData.schemas";

describe("CX exchange options", () => {
	it("accept CI2 and NC2 with every basis", () => {
		for (const exchange of ["CI2", "NC2"])
			for (const basis of ["7D", "30D", "ASK", "BID"])
				expect(
					CXDataExchangeOptionSchema.parse({
						type: "BOTH",
						exchange: `${exchange}_${basis}`,
					}).exchange
				).toBe(`${exchange}_${basis}`);
	});

	it("reject an unknown exchange", () => {
		expect(
			CXDataExchangeOptionSchema.safeParse({
				type: "BOTH",
				exchange: "XX9_7D",
			}).success
		).toBe(false);
	});
});
