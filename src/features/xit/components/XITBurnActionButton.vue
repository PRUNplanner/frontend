<script setup lang="ts">
	import {
		computed,
		type ComputedRef,
		nextTick,
		type PropType,
		ref,
		type Ref,
	} from "vue";

	import { useI18n } from "vue-i18n";
	const { t } = useI18n();

	// Composables
	import { useBurnXITAction } from "@/features/xit/useBurnXITAction";
	import { useXITAction } from "@/features/xit/useXITAction";
	import { usePreferences } from "@/features/preferences/usePreferences";
	import { trackEvent } from "@/lib/analytics/useAnalytics";

	const {
		burnResupplyDays,
		burnOrigin,
		getBurnDisplayClass,
		defaultBuyItemsFromCX,
	} = usePreferences();
	const { transferJSON } = useXITAction();

	// Util
	import { copyToClipboard } from "@/util/data";
	import { formatAmount, formatNumber } from "@/util/numbers";

	// Components
	import MaterialTile from "@/features/material_tile/components/MaterialTile.vue";

	// UI
	import {
		PButton,
		PForm,
		PFormItem,
		PInputNumber,
		PCheckbox,
		PSelect,
		PInput,
		PTable,
		PDrawer,
	} from "@/ui";

	// Constants
	import { XITSTATIONWAREHOUSES } from "@/features/xit/xitConstants";

	// Types & Interfaces
	import type { IXITActionElement } from "@/features/xit/xitAction.types";

	const props = defineProps({
		elements: {
			type: Array as PropType<IXITActionElement[]>,
			required: true,
		},
		// Button Definitions
		buttonText: {
			type: String,
			required: false,
			default: "XIT",
		},
		buttonSize: {
			type: String as PropType<"sm" | "md">,
			required: false,
			default: "md",
		},
		// Drawer Definitions
		drawerTitle: {
			type: String,
			required: false,
			default: "XIT Action",
		},
		drawerWidth: {
			type: Number,
			required: false,
			default: 700,
		},
	});

	// Drawer Display
	const loadDrawer: Ref<boolean> = ref(false);
	const showDrawer: Ref<boolean> = ref(false);

	function show(): void {
		if (!showDrawer.value) {
			trackEvent("xit:burn_open");

			loadDrawer.value = true;
			nextTick().then(() => (showDrawer.value = true));
		}
	}

	// Local State & Watcher
	const localElements: ComputedRef<IXITActionElement[]> = computed(
		() => props.elements
	);

	const fitOptions: { weight: number; volume: number; label: string }[] = [
		{ weight: 500, volume: 500, label: "500" },
		{ weight: 1000, volume: 1000, label: "1k" },
		{ weight: 2000, volume: 2000, label: "2k" },
		{ weight: 3000, volume: 1000, label: "3k/1k" },
		{ weight: 1000, volume: 3000, label: "1k/3k" },
		{ weight: 5000, volume: 5000, label: "5k" },
	];

	const refHideInfinite: Ref<boolean> = ref(false);
	const refMaterialOverrides: Ref<Record<string, number | null>> = ref({});
	const refMaterialInactives: Ref<Set<string>> = ref(new Set([]));

	const { materialTable, totalWeightVolume, totalPrice, fit } =
		useBurnXITAction({
			elements: localElements,
			resupplyDays: burnResupplyDays,
			hideInfinite: refHideInfinite,
			materialOverrides: refMaterialOverrides,
			materialInactives: refMaterialInactives,
		});
</script>

<template>
	<PButton :size="buttonSize" @click="show">
		{{ buttonText }}
	</PButton>

	<PDrawer
		v-if="loadDrawer"
		v-model:show="showDrawer"
		:width="drawerWidth"
		:title="drawerTitle"
		body-class="bg-black">
		<div class="mb-3 grid grid-cols-1 xl:grid-cols-[60%_auto] gap-3">
			<div>
				<PForm>
					<PFormItem :label="t('xit.form.origin')">
						<PSelect
							v-model:value="burnOrigin"
							:options="XITSTATIONWAREHOUSES"
							class="w-full" />
					</PFormItem>
					<PFormItem :label="t('xit.form.target_days')">
						<PInputNumber
							v-model:value="burnResupplyDays"
							:min="0"
							show-buttons
							class="w-full" />
					</PFormItem>
					<PFormItem :label="t('xit.form.buy_from_cx')">
						<p
							v-if="burnOrigin === 'Configure on Execution'"
							class="text-xs text-negative">
							{{ $t("xit.form.buy_from_cx_warning") }}
						</p>
						<PCheckbox
							v-else
							v-model:checked="defaultBuyItemsFromCX"
							:disabled="
								burnOrigin === 'Configure on Execution'
							" />
					</PFormItem>
					<PFormItem :label="t('xit.form.fit_ship')">
						<div class="flex flex-wrap gap-1">
							<PButton
								v-for="fitOption in fitOptions"
								:key="fitOption.label"
								@click="
									() => {
										burnResupplyDays = fit(
											fitOption.weight,
											fitOption.volume
										);
										trackEvent('xit:burn_ship_fit', {
											weight: fitOption.weight,
											volume: fitOption.volume,
										});
									}
								">
								{{ fitOption.label }}
							</PButton>
						</div>
					</PFormItem>
					<PFormItem :label="t('xit.form.hide_infinite')">
						<PCheckbox v-model:checked="refHideInfinite" />
					</PFormItem>
				</PForm>
			</div>
			<div class="flex flex-col gap-3 pb-3 items-end">
				<div>
					<PButton
						@click="
							() => {
								trackEvent('xit:burn_copy');

								copyToClipboard(
									transferJSON(
										materialTable
											.filter(
												(mt) =>
													mt.total !== Infinity &&
													mt.total > 0 &&
													mt.active
											)
											.map((m) => {
												return {
													ticker: m.ticker,
													value: m.total,
												};
											}),
										{
											name: 'Burn Supply',
											origin: burnOrigin,
											buy: defaultBuyItemsFromCX,
										}
									).value
								);
							}
						">
						{{ $t("xit.buttons.copy_json") }}
					</PButton>
				</div>
				<PInput
					:aria-label="$t('xit.form.json')"
					:value="
						transferJSON(
							materialTable
								.filter(
									(mt) =>
										mt.total !== Infinity &&
										mt.total > 0 &&
										mt.active
								)
								.map((m) => {
									return {
										ticker: m.ticker,
										value: m.total,
									};
								}),
							{
								name: 'Burn Supply',
								origin: burnOrigin,
								buy: defaultBuyItemsFromCX,
							}
						).value
					"
					type="textarea"
					class="w-full" />
			</div>
		</div>

		<div
			class="mb-2 flex flex-wrap justify-between gap-x-4 gap-y-1 whitespace-nowrap">
			<div>
				{{
					$t("xit.table.weight_value", {
						value: formatNumber(totalWeightVolume.totalWeight),
					})
				}}
				<span class="pl-1 font-light text-muted">t</span>
			</div>
			<div>
				{{
					$t("xit.table.volume_value", {
						value: formatNumber(totalWeightVolume.totalVolume),
					})
				}}
				<span class="pl-1 font-light text-muted">m³</span>
			</div>
			<div>
				{{
					$t("xit.table.price_value", {
						value: formatNumber(totalPrice),
					})
				}}
				<span class="pl-1 font-light text-muted">ȼ</span>
			</div>
		</div>

		<!-- on phones stock and delta go, burn days sum them up -->
		<PTable striped>
			<thead>
				<tr>
					<th></th>
					<th>{{ $t("xit.table.ticker") }}</th>
					<th class="hidden sm:table-cell">
						{{ $t("xit.table.stock") }}
					</th>
					<th class="hidden sm:table-cell">
						{{ $t("xit.table.delta") }}
					</th>
					<th>{{ $t("xit.table.burn") }}</th>
					<th>{{ $t("xit.table.amount") }}</th>
					<th>{{ $t("xit.table.override") }}</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="e in materialTable" :key="e.ticker">
					<td>
						<PCheckbox
							v-model:checked="e.active"
							:aria-label="
								$t('xit.form.include_label', {
									ticker: e.ticker,
								})
							"
							@update:checked="
								(value) => {
									if (value)
										refMaterialInactives.delete(e.ticker);
									else refMaterialInactives.add(e.ticker);
								}
							" />
					</td>
					<td>
						<MaterialTile :key="e.ticker" :ticker="e.ticker" />
					</td>
					<td class="hidden sm:table-cell">
						{{ formatAmount(e.stock) }}
					</td>
					<td class="hidden sm:table-cell">
						{{ formatNumber(e.delta) }}
					</td>
					<td>
						<span
							:class="
								getBurnDisplayClass(e.burn).value != ''
									? `${
											getBurnDisplayClass(e.burn).value
										} px-2 py-0.75`
									: ''
							">
							{{ formatNumber(e.burn) }}
						</span>
					</td>
					<td>{{ formatAmount(e.total) }}</td>
					<td>
						<PInputNumber
							v-model:value="refMaterialOverrides[e.ticker]"
							:aria-label="
								$t('xit.form.override_label', {
									ticker: e.ticker,
								})
							"
							size="sm"
							:min="0"
							class="max-w-25" />
					</td>
				</tr>
			</tbody>
		</PTable>
		<PButton
			class="mt-3"
			@click="
				copyToClipboard(
					materialTable
						.filter(
							(e) =>
								Number.isFinite(e.total) &&
								e.total > 0 &&
								e.active
						)
						.map(
							(e) =>
								`${e.ticker}\t${formatAmount(e.total).replaceAll(',', '')}`
						)
						.join('\n')
				)
			">
			{{ $t("xit.buttons.copy") }}
		</PButton>
	</PDrawer>
</template>
