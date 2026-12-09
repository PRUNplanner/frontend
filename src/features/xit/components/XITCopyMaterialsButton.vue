<script setup lang="ts">
	import { PButton } from "@/ui";
	import { copyToClipboard } from "@/util/data";
	import { formatAmount } from "@/util/numbers";
	import type { IXITTransferMaterial } from "@/features/xit/xitAction.types";

	const { materials } = defineProps<{ materials: IXITTransferMaterial[] }>();

	function copyMaterials(): void {
		const rows = materials.map(
			({ ticker, value }) =>
				`${ticker}\t${formatAmount(value).replaceAll(",", "")}`
		);
		copyToClipboard(rows.join("\n"));
	}
</script>

<template>
	<PButton class="mt-3" @click="copyMaterials">
		{{ $t("xit.buttons.copy_materials") }}
	</PButton>
</template>
