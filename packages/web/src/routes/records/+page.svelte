<!-- récords de la liga (cuelga de la clasificación, juan 28/12): quién tiene cada uno, de la temporada o de siempre, con
     el partido que lo marcó -->
<script lang="ts">
  import { FORMAT, RECORD_SCOPE, type Format, type RecordDto, type RecordScope } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import RecordTable from '$lib/components/RecordTable.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import { formatLabel } from '$lib/format';
  import { setSearchParams } from '$lib/url-params';
  import { getLocale } from '$lib/paraglide/runtime';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const r = $derived(data.records);
  const list = $derived(r.records[data.scope]);
  const standingsHref = $derived(`/?season=${r.season}&format=${r.format}`);
  const matchHref = (record: RecordDto) =>
    record.matchId === null ? null : `/matches?season=${record.season}&format=${r.format}#match-${record.matchId}`;
</script>

<svelte:head><title>{m.records_title()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.records_title()} back={standingsHref}>
  {#snippet actions()}<SeasonPicker seasons={data.seasons} value={r.season} />{/snippet}
</AppBar>

<main class="page">
  <PageHead title={m.records_title()} back={standingsHref}>
    {#snippet actions()}
      <Segmented
        label={m.format_label()}
        value={r.format}
        onchange={(format: Format) => setSearchParams({ format })}
        options={[
          { value: FORMAT.doubles, label: m.format_doubles() },
          { value: FORMAT.singles, label: m.format_singles() },
        ]}
      />
      <Segmented
        label={m.records_scope()}
        value={data.scope}
        onchange={(scope: RecordScope) => setSearchParams({ scope })}
        options={[
          { value: RECORD_SCOPE.season, label: m.records_season() },
          { value: RECORD_SCOPE.all, label: m.records_all() },
        ]}
      />
    {/snippet}
  </PageHead>

  {#if list.length}
    <RecordTable records={list} href={matchHref} />
  {:else}
    <p class="empty card">{m.records_empty({ format: formatLabel(r.format).toLocaleLowerCase(getLocale()) })}</p>
  {/if}
</main>

<style>
  .empty {
    margin: 0;
    padding: 16px;
    text-align: center;
    color: var(--ink-soft);
  }
</style>
