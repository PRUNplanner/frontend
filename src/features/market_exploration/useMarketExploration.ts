// Composables
import { useQuery } from "@/lib/query_cache/useQuery";

// Types & Interfaces
import type { Exploration } from "@/features/market_exploration/marketExploration.schemas";

export function useMarketExploration() {
	/**
	 * Requests the daily exploration history of
	 * AI1, CI1, IC1, NC1, CI2, NC2 for single material ticker
	 * @author jplacht
	 *
	 * @async
	 * @param {string} ticker Material Ticker, e.g. "DW"
	 * @returns {Promise<Record<string, Exploration[]>>} daily exploration data per exchange
	 */
	async function getMaterialExplorationData(
		ticker: string
	): Promise<Record<string, Exploration[]>> {
		const data: Record<string, Exploration[]> = {
			AI1: [],
			CI1: [],
			IC1: [],
			NC1: [],
			CI2: [],
			NC2: [],
		};

		// fetch multiple exploration data
		const fetchPromises: Promise<Exploration[]>[] = [
			"AI1",
			"CI1",
			"IC1",
			"NC1",
			"CI2",
			"NC2",
		].map((exchangeTicker) =>
			useQuery("GetExplorationData", {
				exchangeTicker: exchangeTicker,
				materialTicker: ticker,
			})
				.execute()
				.then(
					(result: Exploration[]) => (data[exchangeTicker] = result)
				)
		);

		await Promise.all(fetchPromises);

		return data;
	}

	return {
		getMaterialExplorationData,
	};
}
