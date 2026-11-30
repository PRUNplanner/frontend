// Composables
import { useQuery } from "@/lib/query_cache/useQuery";
import { reportError } from "@/lib/analytics/useAnalytics";

// Types & Interfaces
import type { EmpireMaterialIOState } from "@prunplanner/engine/schemas";

// after a failed save (incl. a 401 on a dead token) that empire's next
// save waits this long
const EMPIRE_STATE_BACKOFF_MS = 60_000;

/**
 * Stores the empire state the Empire page calculates, without flooding:
 * only a state that differs from the last stored one (its timestamp
 * aside), one save per empire at a time with only the latest waiting
 * behind it, and none for a while after a failure. Per page instance.
 *
 * @author jplacht
 */
export function useEmpireStateSave() {
	// per empire uuid: the last stored state (no timestamp), the latest
	// state waiting for the save in flight, when saves may resume
	const stored = new Map<string, string>();
	const waiting = new Map<string, EmpireMaterialIOState | undefined>();
	const pausedUntil = new Map<string, number>();

	// a new timestamp every calculation, so leave it out of the comparison
	const contentOf = (state: EmpireMaterialIOState): string =>
		JSON.stringify({
			...state,
			metadata: { ...state.metadata, timestamp: undefined },
		});

	function saveState(empireUuid: string, state: EmpireMaterialIOState) {
		if (waiting.has(empireUuid)) {
			waiting.set(empireUuid, state);
			return;
		}
		const content = contentOf(state);
		if (stored.get(empireUuid) === content) return;
		// ponytail: a state dropped in the pause waits for the next
		// calculation, retry it on a timer if that ever matters
		if (Date.now() < (pausedUntil.get(empireUuid) ?? 0)) return;

		waiting.set(empireUuid, undefined);
		useQuery("PatchEmpireState", { empireUuid, empireState: state })
			.execute()
			.then(
				() => stored.set(empireUuid, content),
				(err) => {
					pausedUntil.set(
						empireUuid,
						Date.now() + EMPIRE_STATE_BACKOFF_MS
					);
					reportError(err);
				}
			)
			.finally(() => {
				const next = waiting.get(empireUuid);
				waiting.delete(empireUuid);
				if (next) saveState(empireUuid, next);
			});
	}

	return { saveState };
}
