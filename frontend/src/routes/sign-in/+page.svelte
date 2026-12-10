<script lang="ts">
	import { Eye, EyeOff } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { waitForService } from '#lib/readiness.js';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
	let registering = $state(false);
	let passwordVisible = $state(false);
	let submitting = $state(false);
	let connecting = $state(false);
	let connectionError = $state('');
	let signInController: AbortController | undefined;
	const register = $derived(form?.register ?? registering);
	onMount(() => {
		const controller = new AbortController();
		connecting = true;
		void fetch(resolve('/health'), {
			cache: 'no-store',
			signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)])
		})
			.catch(() => undefined)
			.finally(() => (connecting = false));
		return () => {
			controller.abort();
			signInController?.abort();
		};
	});
</script>

<main class="auth">
	<section class="card">
		<p class="wordmark">BuyWise<span>.</span></p>
		<h1>{register ? 'Create your account' : 'Sign in to BuyWise'}</h1>
		{#if form?.message}<p role="alert">{form.message}</p>{/if}
		{#if connectionError}<p role="alert">{connectionError}</p>{/if}
		<p role="status" aria-live="polite">
			{#if submitting}Connecting securely. Keep this page open while BuyWise starts.
			{:else if connecting}Connecting to BuyWise…{/if}
		</p>
		<form
			method="POST"
			aria-busy={submitting}
			use:enhance={async ({ cancel, controller }) => {
				if (submitting) {
					cancel();
					return;
				}
				submitting = true;
				connectionError = '';
				registering = register;
				form = null;
				signInController = controller;
				if (!(await waitForService(fetch, resolve('/health'), controller.signal, 90_000))) {
					cancel();
					submitting = false;
					connectionError = 'BuyWise is taking longer to connect. Please try again shortly.';
					return;
				}
				return async ({ update }) => {
					try {
						await update({ reset: false });
					} finally {
						submitting = false;
						signInController = undefined;
					}
				};
			}}
		>
			<label
				>Email <input
					type="email"
					name="email"
					autocomplete="email"
					maxlength="254"
					required
				/></label
			>
			<div class="password-field">
				<label for="password">Password</label>
				<div class="password-input">
					<input
						id="password"
						type={passwordVisible ? 'text' : 'password'}
						name="password"
						autocomplete={register ? 'new-password' : 'current-password'}
						minlength={register ? 8 : undefined}
						maxlength="256"
						aria-describedby={register ? 'password-hint' : undefined}
						spellcheck="false"
						autocapitalize="none"
						required
					/>
					<button
						type="button"
						class="password-toggle"
						aria-controls="password"
						aria-label={passwordVisible ? 'Hide password' : 'Show password'}
						onclick={() => (passwordVisible = !passwordVisible)}
					>
						{#if passwordVisible}
							<EyeOff size={19} aria-hidden="true" />
						{:else}
							<Eye size={19} aria-hidden="true" />
						{/if}
					</button>
				</div>
				{#if register}<small id="password-hint">Use at least 8 characters.</small>{/if}
			</div>
			<button
				class="primary"
				name="intent"
				value={register ? 'register' : 'login'}
				disabled={submitting}
			>
				{submitting ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
			</button>
		</form>
		<button
			class="switch"
			disabled={submitting}
			type="button"
			onclick={() => {
				registering = !register;
				passwordVisible = false;
				form = null;
			}}
		>
			{register ? 'Already have an account? Sign in' : 'Create an account'}
		</button>
	</section>
</main>

<style>
	.auth {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 1.25rem;
		color: var(--foreground);
		background: var(--background);
		font-family: var(--font-body);
	}
	.card {
		width: min(100%, 26rem);
		padding: clamp(1rem, 5vw, 2rem);
		min-width: 0;
		border: 1px solid var(--border);
		border-radius: 22px;
		background: var(--surface);
	}
	.wordmark {
		font: 600 1.2rem var(--font-body);
	}
	.wordmark span {
		color: var(--brand-dot);
	}
	h1 {
		font-size: 1.75rem;
		letter-spacing: -0.04em;
		margin: 0.75rem 0 1.25rem;
	}
	form,
	label,
	.password-field {
		display: grid;
		gap: 0.55rem;
	}
	form {
		gap: 1rem;
	}
	input,
	button {
		min-height: 2.75rem;
		font: inherit;
		border-radius: 12px;
	}
	input {
		width: 100%;
		border: 1px solid var(--border);
		padding: 0.5rem 0.65rem;
		background: transparent;
		color: inherit;
	}
	.password-input {
		position: relative;
	}
	.password-input input {
		padding-inline-end: 3rem;
	}
	.password-input input::-ms-reveal {
		display: none;
	}
	.password-toggle {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0.25rem;
		width: 2.5rem;
		display: grid;
		place-items: center;
		border: 0;
		background: transparent;
		color: inherit;
	}
	.password-field small {
		color: var(--foreground-secondary);
	}
	.primary {
		border: 0;
		background: var(--accent);
		color: var(--accent-foreground);
		font-weight: 600;
	}
	.switch {
		margin-top: 0.75rem;
		border: 0;
		background: transparent;
		color: inherit;
		text-decoration: underline;
	}
	button {
		cursor: pointer;
		transition:
			translate 0.3s cubic-bezier(0.34, 1.5, 0.64, 1),
			opacity 0.2s;
	}
	button:hover {
		opacity: 0.88;
	}
	:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: 3px;
	}
	@media (prefers-reduced-motion: reduce) {
		button {
			transition: none;
		}
	}
</style>
