<!-- entrada: solo con google y solo cuentas de okticket.es -->
<script lang="ts">
  import { page } from '$app/state';
  import Icon from '$lib/components/Icon.svelte';
  import * as m from '$lib/paraglide/messages';

  const ERRORS: Record<string, () => string> = { domain: m.login_error_domain, oidc: m.login_error_oidc };

  const returnTo = $derived(page.url.searchParams.get('returnTo') ?? '/');
  const error = $derived(ERRORS[page.url.searchParams.get('error') ?? '']);
  const href = $derived(`/api/auth/oidc/login?returnTo=${encodeURIComponent(returnTo)}`);
</script>

<svelte:head><title>{m.login_title()}</title></svelte:head>

<main>
  <img src="/logo-on-dark.svg" alt="Okticket" class="logo" />
  <img src="/favicon.svg" alt="" class="ball" />
  <h1>{m.login_title()}</h1>
  <p class="lead">{m.login_lead()}</p>
  {#if error}
    <p class="error" role="alert">{error()}</p>
  {/if}
  <a {href} class="google" data-sveltekit-reload>
    <Icon name="google" size={20} stroke={0} />
    {m.login_google()}
  </a>
  <p class="hint">{m.login_only_company()}</p>
</main>

<style>
  main {
    min-height: 100dvh;
    padding: calc(var(--safe-top) + 48px) 24px 32px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    background: var(--navy);
    color: var(--paper);
    text-align: center;
  }
  .logo {
    height: 28px;
  }
  .ball {
    width: 96px;
    height: 96px;
    margin-top: 24px;
  }
  h1 {
    font-size: 28px;
  }
  .lead {
    margin: 0;
    max-width: 30ch;
    color: var(--on-dark-soft);
  }
  .error {
    margin: 0;
    padding: 10px 14px;
    border-radius: var(--radius-m);
    background: var(--red-wash);
    color: var(--red-ink);
    font-weight: 600;
  }
  .google {
    margin-top: 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 52px;
    padding: 0 24px;
    border-radius: var(--radius-pill);
    background: var(--green);
    color: var(--ink);
    font-weight: 700;
    font-size: 16px;
  }
  .google :global(svg) {
    fill: currentColor;
  }
  .hint {
    margin: 0;
    font-size: 13px;
    color: var(--on-dark-soft);
  }
</style>
