import { describe, it, expect, beforeAll, vi } from "vitest";
import AxiosMockAdapter from "axios-mock-adapter";
import { createPinia, setActivePinia } from "pinia";

import { apiService } from "@/lib/apiService";
import axiosSetup from "@/util/axiosSetup";
import {
	callDataBuildings,
	callDataExchanges,
	callDataMaterials,
	callDataMultiplePOPR,
	callDataMultiplePlanets,
	callDataPlanet,
	callDataRecipes,
	callDataFIOStorage,
	callDataPlanetSearch,
	callDataPlanetSearchSingle,
	callDataPlanetSearchIndex,
	callCXSparklines,
	callExplorationData,
	callMarketSummary,
	callPlanetLastPOPR,
} from "@/features/api/gameData.api";
import type { PlanetSearchAdvancedPayload } from "@prunplanner/engine/schemas";

// test data
import recipes from "@prunplanner/test-data/api_data_recipes.json";
import buildings from "@prunplanner/test-data/api_data_buildings.json";
import materials from "@prunplanner/test-data/api_data_materials.json";
import exchanges from "@prunplanner/test-data/api_data_exchanges.json";
import planets from "@prunplanner/test-data/api_data_planets.json";
import planet_single from "@prunplanner/test-data/api_data_planet_single.json";
import fio_storage from "@prunplanner/test-data/api_data_fio_storage.json";
import planet_search_results from "@prunplanner/test-data/api_data_planet_search.json";
import planet_search_index from "@prunplanner/test-data/api_data_planet_search_index.json";
import exploration_7d_dw from "@/tests/test_data/api_data_exploration_7d_dw.json";
import latest_popr from "@prunplanner/test-data/api_data_popr_latest.json";
import market_summary from "@/tests/test_data/api_data_market_summary.json";

// mock apiService client
const mock = new AxiosMockAdapter(apiService.client);

describe("GameData API Calls", async () => {
	beforeAll(() => {
		setActivePinia(createPinia());
		axiosSetup();
	});

	it("callDataMaterials", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/materials/").reply(200, materials);

		expect(await callDataMaterials()).toStrictEqual(materials);
		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataExchanges", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/exchanges/").reply(200, exchanges);

		expect((await callDataExchanges()).length).toStrictEqual(1850);
		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataRecipes", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/recipes/").reply(200, recipes);

		expect(await callDataRecipes()).toStrictEqual(recipes);
		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataBuildings", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/buildings/").reply(200, buildings);

		expect(await callDataBuildings()).toStrictEqual(buildings);
		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataPlanet", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/planet/KW-020c/").reply(200, planet_single);

		expect(await callDataPlanet("KW-020c")).toStrictEqual(planet_single);
		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataMultiplePlanets", async () => {
		const spyApiServicePost = vi.spyOn(apiService, "post");

		mock.onPost("/data/planets/multiple/").reply(200, planets);

		expect(await callDataMultiplePlanets(["OT-580b"])).toStrictEqual(
			planets
		);
		expect(spyApiServicePost).toHaveBeenCalled();
	});

	it("callDataMultiplePlanets: requests at most 200 ids at once", async () => {
		const spyApiServicePost = vi
			.spyOn(apiService, "post")
			.mockResolvedValue([]);
		spyApiServicePost.mockClear();
		const ids = Array.from({ length: 201 }, (_, i) => `AB-${i}`);

		await callDataMultiplePlanets(ids);

		expect(spyApiServicePost.mock.calls.map((c) => c[1])).toStrictEqual([
			ids.slice(0, 200),
			ids.slice(200),
		]);
		spyApiServicePost.mockRestore();

		expect(await callDataMultiplePlanets([])).toStrictEqual([]);
	});

	it("callDataFIOStorage", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/storage/").reply(200, fio_storage);

		const result = await callDataFIOStorage();

		expect(Object.keys(result.storage_data.planets)).toStrictEqual(
			Object.keys(fio_storage.storage_data.planets)
		);
		expect(Object.keys(result.storage_data.warehouses)).toStrictEqual(
			Object.keys(fio_storage.storage_data.warehouses)
		);
		expect(Object.keys(result.storage_data.ships)).toStrictEqual(
			Object.keys(fio_storage.storage_data.ships)
		);
		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataFIOStorage: backend omits null names and materials", async () => {
		const data = structuredClone(fio_storage);
		for (const ship of Object.values(data.storage_data.ships))
			delete (ship as { Name?: string }).Name;
		for (const site of Object.values(data.sites_data)) {
			delete (site as { PlanetName?: string }).PlanetName;
			for (const building of site.Buildings) {
				delete (building as { RepairMaterials?: unknown })
					.RepairMaterials;
				delete (building as { ReclaimableMaterials?: unknown })
					.ReclaimableMaterials;
			}
		}

		mock.onGet("/data/storage/").reply(200, data);

		const result = await callDataFIOStorage();
		const building = Object.values(result.sites_data)[0].Buildings[0];
		expect(building.RepairMaterials).toStrictEqual([]);
		expect(building.ReclaimableMaterials).toStrictEqual([]);
	});

	it("callDataPlanetSearchIndex", async () => {
		mock.onGet("/data/planets/search-index/").reply(
			200,
			planet_search_index
		);

		const result = await callDataPlanetSearchIndex();

		expect(result.length).toBe(planet_search_index.length);
		expect(result[0]).toStrictEqual(planet_search_index[0]);
	});

	it("callDataPlanetSearchSingle", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/planets/foo/").reply(200, planet_search_results);

		const result = await callDataPlanetSearchSingle("foo");

		expect(result.length).toBe(planet_search_results.length);

		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataPlanetSearch", async () => {
		const spyApiServicePost = vi.spyOn(apiService, "post");

		mock.onPost("/data/planets/search/").reply(200, planet_search_results);

		const params: PlanetSearchAdvancedPayload = {
			materials: [],
			cogc_programs: [],
			environment_rocky: true,
			environment_gaseous: false,
			environment_low_gravity: false,
			environment_high_gravity: false,
			environment_low_pressure: false,
			environment_high_pressure: false,
			environment_low_temperature: false,
			environment_high_temperature: false,
			must_be_fertile: false,
			must_have_localmarket: false,
			must_have_chamberofcommerce: false,
			must_have_warehouse: false,
			must_have_administrationcenter: false,
			must_have_shipyard: false,
		};

		const result = await callDataPlanetSearch(params);

		expect(result.length).toBe(planet_search_results.length);

		expect(spyApiServicePost).toHaveBeenCalled();
	});

	describe("callExplorationData", async () => {
		it("Call API 4 times and create structured result", async () => {
			mock.onGet("/data/cxpc/DW/AI1/").reply(200, exploration_7d_dw);

			const result = await callExplorationData("AI1", "DW");

			expect(result).toStrictEqual(exploration_7d_dw);
		});
	});

	describe("callCXSparklines", async () => {
		it("validates series with gaps", async () => {
			const payload = {
				exchange: "UNIVERSE",
				days: 3,
				series: { RAT: [236.1, null, 235] },
			};
			mock.onGet("/data/cxpc/spark/UNIVERSE/?days=3").reply(200, payload);

			expect(await callCXSparklines("UNIVERSE", 3)).toStrictEqual(
				payload
			);
		});

		it("rejects a non-numeric value", async () => {
			mock.onGet("/data/cxpc/spark/AI1/?days=30").reply(200, {
				exchange: "AI1",
				days: 30,
				series: { RAT: ["236"] },
			});

			await expect(callCXSparklines("AI1")).rejects.toThrow();
		});

		it("asks for VWAP 7D of chosen tickers", async () => {
			const payload = {
				exchange: "AI1",
				days: 90,
				series: { DW: [141] },
			};
			mock.onGet(
				"/data/cxpc/spark/AI1/?days=90&metric=vwap_7d&tickers=DW,RAT"
			).reply(200, payload);

			expect(
				await callCXSparklines("AI1", 90, "vwap_7d", ["DW", "RAT"])
			).toStrictEqual(payload);
		});
	});

	describe("callMarketSummary", () => {
		it("validates the real response", async () => {
			mock.onGet("/data/market/summary/").reply(200, market_summary);
			expect(await callMarketSummary()).toStrictEqual(market_summary);
		});

		it("rejects a broken summary", async () => {
			mock.onGet("/data/market/summary/").reply(200, {
				...market_summary,
				materials: "none",
			});
			await expect(callMarketSummary()).rejects.toThrow();
		});
	});

	it("callPlanetLastPOPR", async () => {
		const spyApiServiceGet = vi.spyOn(apiService, "get");

		mock.onGet("/data/planet/OT-580b/popr/").reply(200, latest_popr);

		const result = await callPlanetLastPOPR("OT-580b");

		expect(result.free_engineer).toBe(latest_popr.free_engineer);

		expect(spyApiServiceGet).toHaveBeenCalled();
	});

	it("callDataMultiplePOPR", async () => {
		const reports = [{ ...latest_popr, planet_natural_id: "OT-580b" }];
		mock.onPost("/data/planets/popr/").reply(200, reports);

		const [report] = await callDataMultiplePOPR(["OT-580b"]);

		expect(report.planet_natural_id).toBe("OT-580b");
		expect(report.free_engineer).toBe(latest_popr.free_engineer);
	});

	it("callDataMultiplePOPR: requests at most 200 ids at once", async () => {
		const spyApiServicePost = vi
			.spyOn(apiService, "post")
			.mockResolvedValue([]);
		spyApiServicePost.mockClear();
		const ids = Array.from({ length: 201 }, (_, i) => `AB-${i}`);

		await callDataMultiplePOPR(ids);

		expect(spyApiServicePost.mock.calls.map((c) => c[1])).toStrictEqual([
			ids.slice(0, 200),
			ids.slice(200),
		]);
		spyApiServicePost.mockRestore();
	});

	describe.each([
		["callDataMultiplePlanets", callDataMultiplePlanets],
		["callDataMultiplePOPR", callDataMultiplePOPR],
	] as const)("%s: chunk concurrency", (_name, call) => {
		// replies after a tick with the chunk's ids, counting requests open
		function spyDelayedPost(failChunk?: number) {
			let open = 0;
			let maxOpen = 0;
			const spy = vi
				.spyOn(apiService, "post")
				.mockImplementation(async (_url, body) => {
					const index = spy.mock.calls.length - 1;
					open++;
					maxOpen = Math.max(maxOpen, open);
					await new Promise((r) => setTimeout(r, 5));
					open--;
					if (index === failChunk) throw new Error(`chunk ${index}`);
					return body;
				});
			return { spy, maxOpen: () => maxOpen };
		}

		it("1,000 ids: 5 requests, at most 2 open, results in order", async () => {
			const { spy, maxOpen } = spyDelayedPost();
			const ids = Array.from({ length: 1000 }, (_, i) => `AB-${i}`);

			const result = await call(ids);

			expect(spy.mock.calls.map((c) => c[1])).toStrictEqual(
				[0, 200, 400, 600, 800].map((i) => ids.slice(i, i + 200))
			);
			expect(maxOpen()).toBe(2);
			expect(result).toStrictEqual(ids);
			spy.mockRestore();
		});

		it("200 ids send one request, none send none", async () => {
			const { spy } = spyDelayedPost();
			const ids = Array.from({ length: 200 }, (_, i) => `AB-${i}`);

			await call(ids);
			expect(spy).toHaveBeenCalledTimes(1);

			spy.mockClear();
			expect(await call([])).toStrictEqual([]);
			expect(spy).not.toHaveBeenCalled();
			spy.mockRestore();
		});

		it("rejects with the failing chunk's error", async () => {
			const { spy } = spyDelayedPost(2);
			const ids = Array.from({ length: 1000 }, (_, i) => `AB-${i}`);

			await expect(call(ids)).rejects.toThrow("chunk 2");
			spy.mockRestore();
		});
	});
});
