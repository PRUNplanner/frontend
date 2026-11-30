import { describe, it, expect, beforeAll, vi } from "vitest";

// Engine
import {
	calculatePlan,
	calculateFinance,
	calculateArea,
	calculateConstructionMaterials,
	calculateTotalConstructionCost,
	calculateVisitation,
	calculateWorkforceConsumption,
	getBuilding,
	getBuildingRecipes,
	groupRecipesByBuilding,
} from "@prunplanner/engine";
import { usePlanContext } from "@/features/planning/usePlanContext";

// Types & Interfaces
import type {
	IPlanContext,
	IMaterialIO,
	IProductionBuilding,
} from "@prunplanner/engine";
import type { Plan } from "@prunplanner/engine/schemas";

// test data
import planet_etherwind from "@prunplanner/test-data/api_data_planet_etherwind.json";
import recipes from "@prunplanner/test-data/api_data_recipes.json";
import {
	emptyPlan,
	etherwindPlan,
	findRecipeSwap,
	largePlan,
	setupPlanningTestData,
} from "@/tests/features/planning/usePlanCalculation.fixtures";

vi.mock("@/database/services/usePlanetData", async () => {
	const actual: any = await vi.importActual(
		"@/database/services/usePlanetData"
	);

	return {
		usePlanetData: vi.fn(() => ({
			getPlanet: vi.fn().mockResolvedValue(planet_etherwind),
			getPlanetSpecialMaterials:
				actual.usePlanetData().getPlanetSpecialMaterials,
		})),
	};
});

function deepFreeze<T>(value: T): T {
	if (value && typeof value === "object") {
		Object.values(value).forEach(deepFreeze);
		Object.freeze(value);
	}
	return value;
}

describe("planning engine", () => {
	let ctx: IPlanContext;

	beforeAll(async () => {
		await setupPlanningTestData();
		const { loadGameData, createContext } = usePlanContext();
		ctx = await createContext(await loadGameData(), "KW-688c", undefined);
	});

	describe("calculatePlan", () => {
		it("never mutates its input", () => {
			const plan = deepFreeze(etherwindPlan());
			const before = JSON.stringify(plan);

			expect(() =>
				calculatePlan(
					{ plan, empire: undefined, cxUuid: undefined },
					ctx
				)
			).not.toThrow();
			expect(JSON.stringify(plan)).toBe(before);
		});

		it("is deterministic and returns fresh objects", () => {
			const input = {
				plan: etherwindPlan(),
				empire: undefined,
				cxUuid: undefined,
			};
			const a = calculatePlan(input, ctx);
			const b = calculatePlan(input, ctx);

			expect(a).toStrictEqual(b);
			expect(a.result).not.toBe(b.result);
		});

		it("skips the core module, habs and storage among production buildings (#782)", () => {
			const clean = etherwindPlan();
			const stray = etherwindPlan();
			stray.plan_data.buildings.push(
				{ name: "CM", amount: 1, active_recipes: [] },
				{ name: "HB1", amount: 2, active_recipes: [] },
				{ name: "STO", amount: 1, active_recipes: [] }
			);
			const input = (plan: Plan) => ({
				plan,
				empire: undefined,
				cxUuid: undefined,
			});

			expect(calculatePlan(input(stray), ctx).result).toStrictEqual(
				calculatePlan(input(clean), ctx).result
			);
		});

		it("recipeOptions: false only leaves out recipe options", () => {
			const plan = etherwindPlan();
			const full = calculatePlan(
				{ plan, empire: undefined, cxUuid: undefined },
				ctx
			);
			const lean = calculatePlan(
				{
					plan,
					empire: undefined,
					cxUuid: undefined,
					recipeOptions: false,
				},
				ctx
			);

			expect(
				full.result.production.buildings[1].recipeOptions.length
			).toBe(21);
			for (const b of full.result.production.buildings)
				b.recipeOptions = [];
			expect(lean).toStrictEqual(full);
		});

		it("builds construction once for the result and the overview (S5)", () => {
			const { result, overview } = calculatePlan(
				{ plan: etherwindPlan(), empire: undefined, cxUuid: undefined },
				ctx
			);

			expect(overview.totalConstructionCost).toBe(
				calculateTotalConstructionCost(
					result.constructionMaterials,
					ctx.prices
				)
			);
			expect(overview.dailyProfit).toBe(result.revenue);
		});

		it("0% efficiency gives finite material I/O, also with an amount-0 recipe (#547)", () => {
			// no housing: workforce satisfaction and so efficiency are 0
			const plan = etherwindPlan();
			plan.plan_data.infrastructure = [];
			const run = () =>
				calculatePlan(
					{ plan, empire: undefined, cxUuid: undefined },
					ctx
				).result;

			const expectFinite = (result: ReturnType<typeof run>) => {
				for (const b of result.production.buildings) {
					expect(b.totalEfficiency).toBe(0);
					for (const ar of b.activeRecipes)
						expect(ar.dailyShare).toBe(0);
				}
				for (const m of result.production.materialio) {
					expect(m.input).toBe(0);
					expect(m.output).toBe(0);
				}
				for (const m of result.materialio)
					expect(Number.isFinite(m.delta)).toBe(true);
			};

			expectFinite(run());

			const { index, recipeid } = findRecipeSwap(plan);
			plan.plan_data.buildings[index].active_recipes.push({
				recipeid,
				amount: 0,
			});
			expectFinite(run());
		});

		it("a building at 0 takes no area and adds nothing, all finite", () => {
			const plan = etherwindPlan();
			const run = () =>
				calculatePlan(
					{ plan, empire: undefined, cxUuid: undefined },
					ctx
				).result;
			const before = run();
			const area = before.production.buildings[0].areaUsed;
			expect(area).toBeGreaterThan(0);

			plan.plan_data.buildings[0].amount = 0;
			const after = run();

			const building = after.production.buildings[0];
			expect(building.amount).toBe(0);
			expect(building.areaUsed).toBe(0);
			// the area it took is free again
			expect(after.area.areaUsed).toBe(before.area.areaUsed - area);
			expect(Number.isFinite(after.revenue)).toBe(true);
			for (const m of after.materialio)
				expect(Number.isFinite(m.delta)).toBe(true);
		});

		it("calculates COGM without a CX", () => {
			const cogm = calculatePlan(
				{ plan: etherwindPlan(), empire: undefined, cxUuid: undefined },
				ctx
			).result.production.buildings[0].activeRecipes[0].cogm;

			expect(cogm?.outputCOGM.length).toBeGreaterThan(0);
		});
	});

	describe("building workforce cost (#254, #490)", () => {
		const technicianOnly = ["HMS", "SCN", "SC", "ALE"];

		it("no housing: no workforce cost and no NaN in COGM", () => {
			const plan = etherwindPlan();
			plan.plan_data.infrastructure = [];
			const { result } = calculatePlan(
				{ plan, empire: undefined, cxUuid: "some-cx" },
				ctx
			);

			for (const b of result.production.buildings) {
				expect(b.workforceDailyCost).toBe(0);
				for (const ar of b.activeRecipes) {
					expect(ar.cogm!.workforceCost).toBe(0);
					expect(
						Object.values(ar.cogm!).some(
							(v) => typeof v === "number" && Number.isNaN(v)
						)
					).toBe(false);
					for (const o of ar.cogm!.outputCOGM)
						expect(Number.isNaN(o.costTotal)).toBe(false);
				}
			}
		});

		// ORC needs settlers and technicians, HB2 only houses settlers
		function orcOnSettlerHabs(): Plan {
			const plan = etherwindPlan();
			plan.plan_data.buildings = [
				{
					name: "ORC",
					amount: 1,
					active_recipes: [
						{
							recipeid: ctx.recipesByBuilding["ORC"][0].recipe_id,
							amount: 1,
						},
					],
				},
			];
			plan.plan_data.infrastructure = [{ building: "HB2", amount: 1 }];
			return plan;
		}

		it("charges no technician consumables without technician housing", () => {
			const plan = orcOnSettlerHabs();
			const run = (c: IPlanContext) =>
				calculatePlan({ plan, empire: undefined, cxUuid: undefined }, c)
					.result.production.buildings[0];

			const orc = run(ctx);
			expect(
				orc.workforceMaterials.filter((m) =>
					technicianOnly.includes(m.ticker)
				)
			).toStrictEqual([]);

			// technician consumable prices don't reach the building's cost
			const expensive = run({
				...ctx,
				prices: {
					getPrice: (ticker, type) =>
						technicianOnly.includes(ticker)
							? 1e6
							: ctx.prices.getPrice(ticker, type),
					getPriceSource: ctx.prices.getPriceSource,
				},
			});
			expect(expensive.activeRecipes[0].cogm).toStrictEqual(
				orc.activeRecipes[0].cogm
			);
			expect(expensive.recipeOptions).toStrictEqual(orc.recipeOptions);
			expect(expensive.dailyRevenue).toBe(orc.dailyRevenue);
		});

		it.each([
			["etherwind, luxuries off", false],
			["large, technicians under-housed", true],
			["ORC on settler habitats", undefined],
		])(
			"sums over buildings to the plan's workforce consumption: %s",
			(_, large) => {
				const plan =
					large === undefined
						? orcOnSettlerHabs()
						: large
							? largePlan()
							: etherwindPlan();
				if (large === false)
					plan.plan_data.workforce.forEach((w) => {
						w.lux1 = false;
						w.lux2 = false;
					});
				const { result } = calculatePlan(
					{ plan, empire: undefined, cxUuid: undefined },
					ctx
				);

				const summed = new Map<string, number>();
				for (const b of result.production.buildings)
					for (const m of b.workforceMaterials)
						summed.set(
							m.ticker,
							(summed.get(m.ticker) ?? 0) + m.input * b.amount
						);
				const planConsumption = calculateWorkforceConsumption(
					result.workforce
				);

				expect([...summed.keys()].sort()).toStrictEqual(
					planConsumption.map((m) => m.ticker).sort()
				);
				for (const m of planConsumption)
					expect(summed.get(m.ticker)).toBeCloseTo(m.input, 9);
			}
		);
	});

	describe("calculateFinance", () => {
		const io = (delta: number, price: number) =>
			({ delta, price }) as IMaterialIO;
		const building = (
			constructionCost: number,
			amount: number,
			dailyProductionFee = 0
		) =>
			({
				constructionCost,
				amount,
				dailyProductionFee,
			}) as IProductionBuilding;

		it("reports the same money in the result and the overview", () => {
			const finance = calculateFinance(
				[io(-2, -100), io(3, 300), io(0, 0)],
				[building(-1800, 2)],
				9000
			);

			expect(finance.revenue).toBe(300);
			expect(finance.cost).toBe(100 + 20);
			expect(finance.profit).toBe(300 - 100 - 20);
			expect(finance.overview).toStrictEqual({
				dailyCost: 100,
				dailyProfit: 300,
				totalConstructionCost: 9000,
				dailyDegradationCost: 20,
				dailyProductionFeeCost: 0,
				profit: 180,
				roi: 50,
			});
		});

		it("subtracts production fees from profit and adds them to cost", () => {
			const finance = calculateFinance(
				[io(-2, -100), io(3, 300)],
				[building(-1800, 2, 15), building(0, 1, 5)],
				9000
			);

			expect(finance.cost).toBe(100 + 20 + 20);
			expect(finance.profit).toBe(300 - 100 - 20 - 20);
			expect(finance.overview.dailyProductionFeeCost).toBe(20);
			expect(finance.overview.profit).toBe(160);
			expect(finance.overview.roi).toBe(9000 / 160);
		});

		it("keeps the sign of zero for an empty plan", () => {
			const { profit, cost, overview } = calculateFinance([], [], 0);

			expect(Object.is(profit, 0)).toBe(true);
			expect(Object.is(cost, 0)).toBe(true);
			expect(Object.is(overview.dailyCost, -0)).toBe(true);
			expect(Object.is(overview.dailyDegradationCost, -0)).toBe(true);
		});
	});

	describe("area, construction and visitation", () => {
		it("area counts the core module, infrastructure and buildings", () => {
			expect(
				calculateArea(emptyPlan().plan_data, 1, ctx.buildings)
			).toEqual({
				permits: 1,
				areaUsed: 25,
				areaTotal: 500,
				areaLeft: 475,
			});
		});

		it("construction always has the core module, only used infrastructure", () => {
			const infrastructure = { HB1: 2, HB2: 0 } as any;
			const list = calculateConstructionMaterials(
				infrastructure,
				[],
				ctx.planet,
				ctx.buildings
			);

			expect(list.map((c) => [c.ticker, c.amount])).toEqual([
				["CM", 1],
				["HB1", 2],
			]);
			expect(infrastructure).toEqual({ HB1: 2, HB2: 0 });
		});

		it("visitation of an empty plan", () => {
			const { storageFilled, dailyWeight } = calculateVisitation({
				materialio: [],
				storage: { STO: 0, STA: 0, STE: 0, STV: 0, STW: 0 },
			});

			expect(dailyWeight).toBe(0);
			expect(storageFilled).toBe(Infinity);
		});
	});

	describe("game data helpers", () => {
		it("getBuilding throws for unknown tickers", () => {
			expect(getBuilding(ctx.buildings, "FP").building_ticker).toBe("FP");
			expect(() => getBuilding(ctx.buildings, "FOO")).toThrowError(
				"Building FOO not available."
			);
		});

		it("groups recipes by building in their order", () => {
			const grouped = groupRecipesByBuilding(recipes as any);
			expect(grouped.FP.map((r) => r.recipe_id)).toEqual(
				recipes
					.filter((r) => r.building_ticker === "FP")
					.map((r) => r.recipe_id)
			);
		});

		it("extraction recipes come from planet resources", () => {
			expect(
				getBuildingRecipes(ctx.recipesByBuilding, "EXT", [])
			).toEqual([]);
			expect(
				getBuildingRecipes(
					ctx.recipesByBuilding,
					"RIG",
					planet_etherwind.resources as any
				).map((r) => r.recipe_id)
			).toEqual(["RIG#H2O"]);
			expect(() =>
				getBuildingRecipes(ctx.recipesByBuilding, "FOO")
			).toThrowError("No recipe data");
		});
	});

	describe("production fees", () => {
		// every category charges, by level
		const FEES = [10, 20, 30, 40, 50] as [
			number,
			number,
			number,
			number,
			number,
		];
		const feeCtx = (): IPlanContext => ({
			...ctx,
			planet: {
				...ctx.planet,
				production_fees: {
					currency: "CIS",
					fees: Object.fromEntries(
						[
							"AGRICULTURE",
							"CHEMISTRY",
							"CONSTRUCTION",
							"ELECTRONICS",
							"FOOD_INDUSTRIES",
							"FUEL_REFINING",
							"MANUFACTURING",
							"METALLURGY",
							"RESOURCE_EXTRACTION",
						].map((c) => [c, FEES])
					),
				},
			},
		});
		const run = (plan: Plan, c: IPlanContext) =>
			calculatePlan({ plan, empire: undefined, cxUuid: undefined }, c);

		it("charges weighted fee × efficiency × amount per day, the per-run fee summed over a day's runs", () => {
			const plan = etherwindPlan();
			// a building that mixes recipes
			const { index, recipeid } = findRecipeSwap(plan);
			plan.plan_data.buildings[index].active_recipes.push({
				recipeid,
				amount: 1,
			});
			const { result } = run(plan, feeCtx());

			const charged = result.production.buildings.filter(
				(b) => b.weightedProductionFee > 0
			);
			expect(charged.length).toBeGreaterThan(0);
			expect(
				result.production.buildings[index].activeRecipes.length
			).toBeGreaterThan(1);

			for (const b of result.production.buildings) {
				expect(b.dailyProductionFee).toBeCloseTo(
					b.weightedProductionFee * b.totalEfficiency * b.amount,
					9
				);
				// runs per day × fee per run, recipe by recipe
				const fromRuns = b.activeRecipes.reduce(
					(sum, ar) =>
						sum +
						((ar.dailyShare * 86_400_000) / ar.time) *
							ar.amount *
							b.amount *
							ar.cogm!.productionFee,
					0
				);
				expect(fromRuns).toBeCloseTo(b.dailyProductionFee, 6);
				// the fee per run is on base time, whatever the efficiency
				for (const ar of b.activeRecipes)
					expect(ar.cogm!.productionFee).toBeCloseTo(
						(b.weightedProductionFee * ar.recipe.time_ms) /
							86_400_000,
						12
					);
			}
		});

		it("lowers profit, ROI, building revenue, COGM and every recipe option by the fees", () => {
			const plan = etherwindPlan();
			const without = run(plan, ctx);
			const withFees = run(plan, feeCtx());
			const fees = withFees.result.production.buildings.reduce(
				(sum, b) => sum + b.dailyProductionFee,
				0
			);

			expect(fees).toBeGreaterThan(0);
			expect(withFees.overview.dailyProductionFeeCost).toBe(fees);
			expect(withFees.overview.profit).toBeCloseTo(
				without.overview.profit - fees,
				6
			);
			expect(withFees.result.profit).toBeCloseTo(
				without.result.profit - fees,
				6
			);
			expect(withFees.result.cost).toBeCloseTo(
				without.result.cost + fees,
				6
			);
			expect(withFees.overview.roi).toBe(
				withFees.overview.totalConstructionCost /
					withFees.overview.profit
			);

			withFees.result.production.buildings.forEach((b, i) => {
				const a = without.result.production.buildings[i];
				expect(b.dailyRevenue).toBeCloseTo(
					a.dailyRevenue - b.dailyProductionFee,
					6
				);
				b.activeRecipes.forEach((ar, j) =>
					expect(ar.cogm!.totalCost).toBeCloseTo(
						a.activeRecipes[j].cogm!.totalCost +
							ar.cogm!.productionFee,
						9
					)
				);
				b.recipeOptions.forEach((o, j) =>
					expect(o.dailyRevenue).toBeCloseTo(
						a.recipeOptions[j].dailyRevenue -
							b.weightedProductionFee * b.totalEfficiency,
						6
					)
				);
			});
		});

		it("Overview profit = revenue − material cost − degradation − fees", () => {
			const { overview } = run(etherwindPlan(), feeCtx());

			expect(overview.profit).toBeCloseTo(
				overview.dailyProfit -
					overview.dailyCost -
					overview.dailyDegradationCost -
					overview.dailyProductionFeeCost,
				6
			);
		});

		it("changes nothing on a planet without fees, all zeros or null", () => {
			const plan = etherwindPlan();
			const zeros = feeCtx();
			zeros.planet.production_fees!.fees = Object.fromEntries(
				Object.keys(zeros.planet.production_fees!.fees).map((c) => [
					c,
					[0, 0, 0, 0, 0],
				])
			);
			const none = run(plan, {
				...ctx,
				planet: { ...ctx.planet, production_fees: null },
			});

			expect(run(plan, zeros)).toStrictEqual(none);
			expect(none.overview.dailyProductionFeeCost).toBe(0);
			for (const b of none.result.production.buildings) {
				expect(b.dailyProductionFee).toBe(0);
				for (const ar of b.activeRecipes)
					expect(ar.cogm!.productionFee).toBe(0);
			}
		});

		it("charges nothing at amount 0 or 0% efficiency, all finite", () => {
			const plan = etherwindPlan();
			plan.plan_data.buildings[0].amount = 0;
			for (const ar of plan.plan_data.buildings[1].active_recipes)
				ar.amount = 0;
			const idle = run(plan, feeCtx()).result.production.buildings;
			expect(idle[0].dailyProductionFee).toBe(0);
			expect(idle[1].dailyProductionFee).toBe(0);

			// no housing: 0% efficiency
			const stopped = etherwindPlan();
			stopped.plan_data.infrastructure = [];
			const { result, overview } = run(stopped, feeCtx());
			for (const b of result.production.buildings) {
				expect(b.dailyProductionFee).toBe(0);
				expect(Number.isFinite(b.dailyRevenue)).toBe(true);
			}
			expect(overview.dailyProductionFeeCost).toBe(0);
			expect(Number.isFinite(overview.profit)).toBe(true);
		});
	});
});
