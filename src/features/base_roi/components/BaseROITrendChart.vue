<script setup lang="ts">
	import { computed } from "vue";

	import { useI18n } from "vue-i18n";
	const { t } = useI18n();

	// Util
	import {
		aggregateDays,
		historyDays,
		profitHistory,
	} from "@/features/base_roi/baseROIHistory";
	import { profitTrend } from "@/features/base_roi/baseROITrend";
	import { useChartTheme } from "@/ui/charts/chartTheme";

	// Static
	import { HISTORY_DAYS } from "@/features/base_roi/baseROI.constants";

	// Components
	import BaseROIChartControls from "@/features/base_roi/components/BaseROIChartControls.vue";
	import { ExpandMoreSharp } from "@vicons/material";
	import PLineChart from "@/ui/charts/PLineChart.vue";

	// Types & Interfaces
	import type { BaseROISettings } from "@/features/base_roi/baseROI.schemas";
	import type {
		IBaseROIExact,
		IBaseROIRow,
		IBaseROISeries,
	} from "@/features/base_roi/baseROI.types";
	import type { ILineSeries } from "@/ui/charts/charts.types";

	/**
	 * Volume-weighted daily profit of the last HISTORY_DAYS days: per industry, and
	 * per building, product or recipe as the search drills in. Above the
	 * table, from the table's rows and price history.
	 */
	const { rows, shown, search, exact, series, historyFailed } = defineProps<{
		/** shown rows before the search, for the profit history */
		rows: IBaseROIRow[];
		/** the table's rows, searched */
		shown: IBaseROIRow[];
		search: string;
		exact: IBaseROIExact | null;
		series: IBaseROISeries | null;
		historyFailed: boolean;
	}>();
	// the chart controls: range and aggregation
	const settings = defineModel<BaseROISettings>("settings", {
		required: true,
	});

	const theme = useChartTheme();
	const days = historyDays(HISTORY_DAYS);

	// every row's profit per day, again only when the rows or prices change
	const profits = computed(() => {
		const map = new Map<string, number[]>();
		// collapsed: no chart, no history pass
		if (!series || !settings.value.trendOpen) return map;
		for (const row of rows)
			map.set(row.key, profitHistory(row, series, HISTORY_DAYS).profit);
		return map;
	});

	const trend = computed(() =>
		profitTrend(shown, profits.value, search, exact)
	);

	const title = computed(() =>
		t(`base_roi.trend.title_${trend.value.level}`, {
			focus:
				trend.value.level === "building"
					? t(`base_roi.industry.${trend.value.focus}`)
					: trend.value.focus,
		})
	);

	// the app's distinct chart hues: one per line, 7 lines at most
	const colors = computed(() => [
		...["AI1", "CI1", "IC1", "NC1"].map((c) => theme.value.exchange(c)),
		theme.value.positive,
		theme.value.warning,
		theme.value.negative,
	]);
	const chartSeries = computed<ILineSeries[]>(() =>
		trend.value.lines.map((l, i) => ({
			key: l.key,
			label:
				trend.value.level === "industry"
					? l.key
						? t(`base_roi.industry.${l.key}`)
						: t("base_roi.trend.no_industry")
					: l.key,
			color: colors.value[i % colors.value.length],
			values: l.values,
		}))
	);
	const chart = computed(() =>
		aggregateDays(
			days,
			chartSeries.value,
			settings.value.chartRange,
			settings.value.chartBucket
		)
	);
</script>

<template>
	<section
		v-if="!historyFailed"
		class="flex flex-col gap-1"
		aria-labelledby="base-roi-trend-title"
		data-base-roi-trend>
		<div class="flex flex-row flex-wrap items-center justify-between gap-2">
			<h2 id="base-roi-trend-title" class="text-sm font-bold">
				<button
					type="button"
					class="flex flex-row items-center gap-1 text-left"
					:aria-expanded="settings.trendOpen"
					aria-controls="base-roi-trend"
					@click="
						settings = {
							...settings,
							trendOpen: !settings.trendOpen,
						}
					">
					<ExpandMoreSharp
						class="size-5 shrink-0 transition-transform"
						:class="settings.trendOpen ? '' : '-rotate-90'" />
					{{ title }}
				</button>
			</h2>
			<BaseROIChartControls
				v-if="settings.trendOpen"
				v-model:settings="settings" />
		</div>
		<div
			v-if="settings.trendOpen"
			id="base-roi-trend"
			class="flex flex-col gap-1">
			<div
				v-if="!series"
				aria-busy="true"
				data-skeleton
				class="h-80 rounded bg-white/5 motion-safe:animate-pulse" />
			<p
				v-else-if="!chartSeries.length"
				class="h-80 flex items-center justify-center text-muted">
				{{ t("base_roi.trend.empty") }}
			</p>
			<div v-else class="h-80">
				<PLineChart
					:days="chart.days"
					:series="chart.series"
					:label="title" />
			</div>
			<p class="text-xs text-muted">
				{{ t("base_roi.trend.note") }}
				<!-- a span, not a template: no text at a fragment's edge (page translation) -->
				<span v-if="trend.more">
					· {{ t("base_roi.trend.more", { n: trend.more }) }}
				</span>
			</p>
		</div>
	</section>
</template>
