import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Composables
import { useEmpireStateSave } from "@/features/empire/useEmpireStateSave";
import { reportError } from "@/lib/analytics/useAnalytics";

// Types & Interfaces
import type { EmpireMaterialIOState } from "@prunplanner/engine/schemas";

const reply: { fail?: Error } = {};
const patches: unknown[] = [];
let resolvers: Array<() => void> = [];

vi.mock("@/lib/analytics/useAnalytics", () => ({ reportError: vi.fn() }));
vi.mock("@/lib/query_cache/useQuery", () => ({
	useQuery: (_name: string, params: unknown) => ({
		execute: () => {
			patches.push(params);
			const fail = reply.fail;
			return new Promise<void>((resolve, reject) =>
				resolvers.push(() => (fail ? reject(fail) : resolve()))
			);
		},
	}),
}));

function state(plans: number, timestamp = "2026-11-30T10:00:00Z") {
	return {
		metadata: {
			faction: "NONE",
			permits_used: 1,
			permits_total: 2,
			plan_count: plans,
			timestamp,
		},
		empire_total: {},
		plan_details: {},
	} as EmpireMaterialIOState;
}

// answers every save in flight, then lets the follow-ups run
async function answer() {
	const now = resolvers;
	resolvers = [];
	now.forEach((r) => r());
	await vi.advanceTimersByTimeAsync(0);
}

describe("useEmpireStateSave", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		patches.length = 0;
		resolvers = [];
		reply.fail = undefined;
		vi.mocked(reportError).mockClear();
	});
	afterEach(() => vi.useRealTimers());

	it("skips a state equal to the stored one, its timestamp aside", async () => {
		const { saveState } = useEmpireStateSave();

		saveState("e1", state(1));
		await answer();
		saveState("e1", state(1, "2026-11-30T11:00:00Z"));
		await answer();
		expect(patches).toHaveLength(1);

		saveState("e1", state(2));
		saveState("e2", state(1));
		expect(patches).toHaveLength(3);
	});

	it("keeps one save in flight per empire and sends only the latest after it", async () => {
		const { saveState } = useEmpireStateSave();

		saveState("e1", state(1));
		saveState("e1", state(2));
		saveState("e1", state(3));
		expect(patches).toHaveLength(1);

		await answer();
		expect(patches).toHaveLength(2);
		expect(patches[1]).toEqual({ empireUuid: "e1", empireState: state(3) });

		// the trailing one already went out: an equal state sends nothing
		await answer();
		saveState("e1", state(3));
		expect(patches).toHaveLength(2);
	});

	it("drops the waiting state when it equals the one just stored", async () => {
		const { saveState } = useEmpireStateSave();

		saveState("e1", state(1));
		saveState("e1", state(1, "2026-11-30T11:00:00Z"));
		await answer();
		expect(patches).toHaveLength(1);
	});

	it("sends nothing for a minute after a failed save, e.g. a 401", async () => {
		const { saveState } = useEmpireStateSave();
		const unauthorized = Object.assign(new Error("401"), { status: 401 });
		reply.fail = unauthorized;

		saveState("e1", state(1));
		await answer();
		expect(reportError).toHaveBeenCalledWith(unauthorized);

		saveState("e1", state(2));
		await vi.advanceTimersByTimeAsync(59_000);
		saveState("e1", state(3));
		expect(patches).toHaveLength(1);

		// other empires are not held back
		saveState("e2", state(1));
		expect(patches).toHaveLength(2);

		reply.fail = undefined;
		await vi.advanceTimersByTimeAsync(1_000);
		saveState("e1", state(3));
		expect(patches).toHaveLength(3);
	});
});
