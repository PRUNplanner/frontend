<script setup lang="ts">
	import { PButton } from "@/ui";
	import { trackEvent } from "@/lib/analytics/useAnalytics";
	import { copyToClipboard } from "@/util/data";
	import type { IXITTransferMaterial } from "@/features/xit/xitAction.types";

	const { materials, drawer } = defineProps<{
		materials: IXITTransferMaterial[];
		drawer: "burn" | "transfer";
	}>();

	async function copyMaterials(): Promise<void> {
		const rows = materials.map(
			({ ticker, value }) => `${ticker}\t${String(value)}`
		);
		if (await copyToClipboard(rows.join("\n"))) {
			trackEvent("xit:materials_copy", { drawer });
		}
	}
</script>

<template>
	<PButton class="mt-3" @click="copyMaterials">
		{{ $t("xit.buttons.copy_materials") }}
	</PButton>
</template>
