<script setup lang="ts">
	import { computed, defineAsyncComponent, ref, watch } from "vue";

	import { useI18n } from "vue-i18n";
	const { t } = useI18n();

	// Stores
	import { useUserStore } from "@/stores/userStore";
	import { usePlanningStore } from "@/stores/planningStore";

	// Composables
	import { useBaseROI } from "@/features/base_roi/useBaseROI";
	import { useBaseROISettings } from "@/features/base_roi/useBaseROISettings";

	// Util
	import {
		resolveSearch,
		searchRows,
	} from "@/features/base_roi/baseROIMetrics";

	// Components
	import HelpPanel from "@/features/help/components/HelpPanel.vue";
	import CXPreferenceSelector from "@/features/exchanges/components/CXPreferenceSelector.vue";
	import BaseROISettingsPanel from "@/features/base_roi/components/BaseROISettingsPanel.vue";
	import BaseROITable from "@/features/base_roi/components/BaseROITable.vue";
	import BaseROITrendChart from "@/features/base_roi/components/BaseROITrendChart.vue";
	const BaseROISetup = defineAsyncComponent(
		() => import("@/features/base_roi/components/BaseROISetup.vue")
	);
	const BaseROIChartDrawer = defineAsyncComponent(
		() => import("@/features/base_roi/components/BaseROIChartDrawer.vue")
	);

	// UI
	import { PButton } from "@/ui";
	import { InsightsSharp } from "@vicons/material";

	/**
	 * The Base ROI page. Renders at once from the stored settings; the
	 * loaders in the `loader` slot set `ready` when game data and CX
	 * preferences are in, then the table calculates.
	 */
	const { ready } = defineProps<{ ready: boolean }>();
	const cxUuid = defineModel<string | undefined>("cxUuid", {
		required: true,
	});

	// the CX actually priced with: one gone from the store (logout, expired
	// session, deleted in another tab) falls back to no preference
	const planningStore = usePlanningStore();
	const activeCXUuid = computed(() =>
		cxUuid.value && planningStore.cxs[cxUuid.value]
			? cxUuid.value
			: undefined
	);

	const { settings, hasStored } = useBaseROISettings();
	const {
		calculate,
		game,
		tryOnPlanet,
		preferenceExchanges,
		filtered,
		step,
		progress,
		planetRowsPending,
		firstLoad,
		series,
		historyFailed,
		staffing,
		populationFailed,
	} = useBaseROI(settings, activeCXUuid);

	// first visit: the setup asks before anything is stored
	const setupOpen = ref(!hasStored.value);

	// a setting the engine reads, or the CX preference: calculate again
	// a key of their values: a new settings object alone changes nothing
	watch(
		() => {
			const s = settings.value;
			return [
				ready,
				s.cogc,
				s.experts,
				s.bufferDays,
				s.maxJumps,
				activeCXUuid.value,
			].join("|");
		},
		() => {
			if (ready) void calculate();
		},
		{ immediate: true }
	);

	// the search above the table: not a limit, so not counted as hidden;
	// exact hits first, the partial matches on request
	const search = ref("");
	const exact = computed(() =>
		game.value
			? resolveSearch(search.value, game.value, (e) =>
					t(`base_roi.industry.${e}`)
				)
			: null
	);
	const searched = computed(() =>
		searchRows(filtered.value.rows, exact.value, search.value)
	);
	const showPartial = ref(false);
	watch(search, () => (showPartial.value = false));
	const shown = computed(() =>
		showPartial.value
			? [...searched.value.rows, ...searched.value.partial]
			: searched.value.rows
	);

	// logged out: no CX preferences, prices from Universe 30D
	const userStore = useUserStore();

	const exchanges = computed(() => {
		void activeCXUuid.value;
		return ready ? preferenceExchanges() : [];
	});

	const chartOpen = computed({
		get: () => settings.value.chartOpen,
		set: (v) => (settings.value = { ...settings.value, chartOpen: v }),
	});
	const hasRows = computed(() => shown.value.length > 0);
	const active = ref<string | null>(null);

	// a dot hovered in the chart scrolls the page to its row
	const tableBox = ref<HTMLElement | null>(null);
	watch(active, (key) => {
		if (!key) return;
		tableBox.value
			?.querySelector(`tr[data-row-key="${CSS.escape(key)}"]`)
			?.scrollIntoView({ block: "nearest" });
	});
</script>

<template>
	<div class="min-h-screen flex flex-col">
		<div
			class="px-6 py-3 border-b border-white/10 flex flex-row flex-wrap gap-x-6 gap-y-2 justify-between">
			<h1 class="text-2xl font-bold my-auto">
				{{ t("base_roi.title") }}
			</h1>
			<div class="flex flex-row flex-wrap items-center gap-3">
				<template v-if="userStore.isLoggedIn">
					<span class="text-muted">{{
						t("base_roi.cx_select")
					}}</span>
					<!-- its options are read once: mounted after the CX list loaded -->
					<CXPreferenceSelector
						v-if="ready"
						v-model:cx-uuid="cxUuid"
						class="w-56 max-w-full"
						:aria-label="t('base_roi.cx_select')" />
					<span
						v-else
						aria-hidden="true"
						class="block h-8 w-56 max-w-full rounded bg-white/5 motion-safe:animate-pulse" />
				</template>
				<!-- logged out: no CX preferences to choose from -->
				<span v-else data-universe-prices class="text-muted">
					{{ t("base_roi.universe_prices") }} ·
					{{ t("base_roi.universe_prices_hint") }}
				</span>
				<HelpPanel article="tools_base_roi" />
				<PButton
					:pressed="chartOpen && hasRows"
					:disabled="!hasRows"
					@click="chartOpen = !chartOpen">
					<template #icon><InsightsSharp /></template>
					{{ t("base_roi.chart_button") }}
				</PButton>
			</div>
		</div>

		<div class="grow px-6 py-3 flex flex-col gap-3">
			<!-- side by side on wide screens: the chart fills the space the settings leave -->
			<div class="grid grid-cols-1 2xl:grid-cols-2 gap-3 items-start">
				<BaseROISettingsPanel
					v-model:settings="settings"
					:exchanges="exchanges"
					@setup="setupOpen = true" />
				<!-- charts the table's rows, the search drills in; a skeleton until the prices are in -->
				<BaseROITrendChart
					v-model:settings="settings"
					:rows="filtered.rows"
					:shown="shown"
					:search="search"
					:exact="exact"
					:series="series"
					:history-failed="historyFailed" />
			</div>
			<div ref="tableBox" class="relative">
				<BaseROITable
					v-model:settings="settings"
					v-model:search="search"
					v-model:show-partial="showPartial"
					:rows="shown"
					:exact="exact"
					:partial-count="searched.partial.length"
					:hidden="filtered.hidden"
					:step="ready ? step : 'game'"
					:progress="progress"
					:first-load="firstLoad"
					:planet-rows-pending="planetRowsPending"
					:series="series"
					:history-failed="historyFailed"
					:staffing="staffing"
					:population-failed="populationFailed"
					:active="active"
					:try-on-planet="tryOnPlanet"
					:cx-uuid="activeCXUuid" />
				<!-- the data loaders: steps or an error over the table box only when slow -->
				<div
					:class="
						ready ? 'hidden' : 'absolute inset-x-0 top-12 bottom-0'
					">
					<slot name="loader" />
				</div>
			</div>
		</div>

		<BaseROIChartDrawer
			v-if="chartOpen && hasRows"
			v-model:show="chartOpen"
			v-model:active="active"
			:rows="shown" />
		<BaseROISetup
			v-if="setupOpen && ready"
			v-model:show="setupOpen"
			v-model:settings="settings"
			v-model:cx-uuid="cxUuid" />
	</div>
</template>
