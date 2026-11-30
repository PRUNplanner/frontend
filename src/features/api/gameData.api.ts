import pLimit from "p-limit";

// services
import { apiService } from "@/lib/apiService";

// schemas
import {
	BuildingPayloadSchema,
	CXSparklinesSchema,
	ExchangePayloadSchema,
	FIOStorageSchema,
	MaterialPayloadSchema,
	PlanetMultiplePayloadSchema,
	PlanetMultipleRequestPayloadSchema,
	PlanetSchema,
	PlanetSearchAdvancedPayloadSchema,
	PlanetSearchIndexSchema,
	PlanetPopulationReportsSchema,
	PopulationReportSchema,
	RecipePayloadSchema,
} from "@prunplanner/engine/schemas";

// types
import type {
	Material,
	Exchange,
	Recipe,
	Building,
	CXSparklineMetric,
	CXSparklines,
	Planet,
	FIOStorage,
	PlanetSearchAdvancedPayload,
	PlanetSearchIndexEntry,
	PlanetPopulationReport,
	PopulationReport,
} from "@prunplanner/engine/schemas";
import {
	ExplorationPayloadSchema,
	type Exploration,
} from "@/features/market_exploration/marketExploration.schemas";
import {
	MarketSummarySchema,
	type MarketSummary,
} from "@/features/api/schemas/marketSummary.schemas";

/**
 * Chunk requests open at once. All chunks of a ~3,000-planet refresh at
 * once (16–19 POSTs) pushed the API p95 over 1 s (Axiom monitor
 * "API slow", 2026-11-27).
 */
const PLANET_BATCH_IN_FLIGHT = 2;

/**
 * Sends ids in chunks of 200 (the backend's limit), at most
 * PLANET_BATCH_IN_FLIGHT at once, results in chunk order
 * @author jplacht
 *
 * @param {string[]} ids Planet Natural Ids
 * @param {(chunk: string[]) => Promise<T[]>} send One chunk's request
 * @returns {Promise<T[]>} All results; rejects on the first failed chunk
 */
async function postInChunks<T>(
	ids: string[],
	send: (chunk: string[]) => Promise<T[]>
): Promise<T[]> {
	const limit = pLimit(PLANET_BATCH_IN_FLIGHT);
	const chunks: string[][] = [];
	for (let i = 0; i < ids.length; i += 200)
		chunks.push(ids.slice(i, i + 200));

	const results = await Promise.all(
		chunks.map((chunk) => limit(() => send(chunk)))
	);
	return results.flat();
}

/**
 * Calls the /data/materials API endpoint
 * @author jplacht
 *
 * @export
 * @async
 * @returns {Promise<Material[]>} List of Materials
 */
export async function callDataMaterials(): Promise<Material[]> {
	return apiService.get("/data/materials/", MaterialPayloadSchema);
}

/**
 * Calls the /data/exchanges API endpoint
 * @author jplacht
 *
 * @export
 * @async
 * @returns {Promise<Exchange[]>} List of Exchange Data
 */
export async function callDataExchanges(): Promise<Exchange[]> {
	return apiService.get("/data/exchanges/", ExchangePayloadSchema);
}

/**
 * Calls the /data/recipes API endpoint
 * @author jplacht
 *
 * @export
 * @async
 * @returns {Promise<Recipe[]>} List of Recipes
 */
export async function callDataRecipes(): Promise<Recipe[]> {
	return apiService.get("/data/recipes/", RecipePayloadSchema);
}

/**
 * Calls the /data/buildings API endpoint
 * @author jplacht
 *
 * @export
 * @async
 * @returns {Promise<Building[]>} List of Buildings
 */
export async function callDataBuildings(): Promise<Building[]> {
	return apiService.get("/data/buildings/", BuildingPayloadSchema);
}

/**
 * Calls the /data/planet API endpoint to fetch a single
 * planets data
 * @author jplacht
 *
 * @export
 * @async
 * @param {string} planetNaturalId Planet Natural Id ('OT-580b')
 * @returns {Promise<Planet>} Planet Data
 */
export async function callDataPlanet(planetNaturalId: string): Promise<Planet> {
	return apiService.get(`/data/planet/${planetNaturalId}/`, PlanetSchema);
}

/**
 * Calls the /data/planet/multiple API endpoint to fetch
 * multiple planets and their data, in requests of at most
 * 200 ids (the backend's limit)
 * @author jplacht
 *
 * @export
 * @async
 * @param {string[]} planetNaturalIds List of Planet Natural Ids (['OT-580b', 'ZV-759c'])
 * @returns {Promise<Planet[]>} List of Planets Data
 */
export async function callDataMultiplePlanets(
	planetNaturalIds: string[]
): Promise<Planet[]> {
	return postInChunks(planetNaturalIds, (chunk) =>
		apiService.post(
			"/data/planets/multiple/",
			chunk,
			PlanetMultipleRequestPayloadSchema,
			PlanetMultiplePayloadSchema
		)
	);
}

/**
 * Calls the /data/fio_storage endpoint to fetch users
 * FIO Storage data
 * @author jplacht
 *
 * @export
 * @async
 * @returns {Promise<FIOStorage>}
 */
export async function callDataFIOStorage(): Promise<FIOStorage> {
	return apiService.get("/data/storage/", FIOStorageSchema);
}

/**
 * Calls /data/planets/{searchId} to execute a basic planet search
 * @author jplacht
 *
 * @export
 * @async
 * @param {string} searchId Planet Natural Id or Name Part
 * @returns {Promise<Planet[]>} Search Results
 */
export async function callDataPlanetSearchSingle(
	searchId: string
): Promise<Planet[]> {
	return apiService.get(
		`/data/planets/${searchId}/`,
		PlanetMultiplePayloadSchema
	);
}

/**
 * Fetches the slim planet index the planet search filters client-side
 * @author jplacht
 *
 * @returns {Promise<PlanetSearchIndexEntry[]>} Every planet
 */
export async function callDataPlanetSearchIndex(): Promise<
	PlanetSearchIndexEntry[]
> {
	return apiService.get(
		"/data/planets/search-index/",
		PlanetSearchIndexSchema
	);
}

/**
 * Executes a planet search request with set of parameters
 * @author jplacht
 *
 * @export
 * @async
 * @param {PlanetSearchAdvancedPayload} searchData Search Parameter
 * @returns {Promise<Planet[]>} Search Results
 */
export async function callDataPlanetSearch(
	searchData: PlanetSearchAdvancedPayload
): Promise<Planet[]> {
	return apiService.post(
		"/data/planets/search/",
		searchData,
		PlanetSearchAdvancedPayloadSchema,
		PlanetMultiplePayloadSchema
	);
}

/**
 * Calls the market exploration endpoint to fetch data
 * @author jplacht
 *
 * @export
 * @async
 * @param {string} exchange Exchange Code
 * @param {string} ticker Material Ticker
 * @returns {Promise<Exploration[]>} Exploration data
 */
export async function callExplorationData(
	exchange: string,
	ticker: string
): Promise<Exploration[]> {
	return apiService.get(
		`/data/cxpc/${ticker}/${exchange}/`,
		ExplorationPayloadSchema
	);
}

/**
 * Calls the CXPC sparkline endpoint: VWAP of every ticker on one
 * exchange, oldest first
 * @author jplacht
 *
 * @export
 * @async
 * @param {string} exchange Exchange Code, e.g. "UNIVERSE"
 * @param {number} days number of days, 30 by default
 * @param {CXSparklineMetric} [metric] daily VWAP (default) or rolling VWAP 7D
 * @param {string[]} [tickers] only these tickers (at most 50)
 * @returns {Promise<CXSparklines>} Sparkline series per ticker
 */
export async function callCXSparklines(
	exchange: string,
	days: number = 30,
	metric?: CXSparklineMetric,
	tickers?: string[]
): Promise<CXSparklines> {
	const query = new URLSearchParams({ days: String(days) });
	if (metric) query.set("metric", metric);
	if (tickers) query.set("tickers", tickers.join(","));
	return apiService.get(
		`/data/cxpc/spark/${exchange}/?${query.toString().replaceAll("%2C", ",")}`,
		CXSparklinesSchema
	);
}

/**
 * Calls the public market report summary
 * @author jplacht
 *
 * @export
 * @async
 * @returns {Promise<MarketSummary>} Market summary
 */
export async function callMarketSummary(): Promise<MarketSummary> {
	return apiService.get("/data/market/summary/", MarketSummarySchema);
}

/**
 * Calls the population report endpoint and fetches the latest available report
 * @author jplacht
 *
 * @export
 * @async
 * @param {string} planetNaturalId Planet Natural Id
 * @returns {Promise<PopulationReport>} Population Report Data
 */
export async function callPlanetLastPOPR(
	planetNaturalId: string
): Promise<PopulationReport> {
	return apiService.get(
		`/data/planet/${planetNaturalId}/popr/`,
		PopulationReportSchema
	);
}

/**
 * Calls the bulk population report endpoint, 200 planets per request
 * @author jplacht
 *
 * @export
 * @async
 * @param {string[]} planetNaturalIds Planet Natural Ids
 * @returns {Promise<PlanetPopulationReport[]>} Latest reports, planets without one are left out
 */
export async function callDataMultiplePOPR(
	planetNaturalIds: string[]
): Promise<PlanetPopulationReport[]> {
	return postInChunks(planetNaturalIds, (chunk) =>
		apiService.post(
			"/data/planets/popr/",
			chunk,
			PlanetMultipleRequestPayloadSchema,
			PlanetPopulationReportsSchema
		)
	);
}
