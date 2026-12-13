<script lang="ts">
	let { message }: { message: string | null } = $props();
</script>

<div role="status" aria-live="polite">
	{#if message}
		<div class="toast">{message}</div>
	{/if}
</div>

<style>
	.toast {
		position: fixed;
		left: 50%;
		bottom: calc(20px + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 40;
		padding: 10px 16px;
		border-radius: var(--radius-pill);
		background: var(--ink);
		color: var(--bg);
		font-size: 14px;
		font-weight: 600;
		box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);
		pointer-events: none;
		animation: toast-in 160ms ease-out both;
	}
	@keyframes toast-in {
		from {
			opacity: 0;
			transform: translate(-50%, 8px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.toast {
			animation: none;
		}
	}
</style>
