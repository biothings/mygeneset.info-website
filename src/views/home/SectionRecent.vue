<template>
  <AppSection>
    <AppHeading level="2" link="curated-genesets-by-source">
      Curated Genesets by Source
    </AppHeading>

    <AppTable v-if="rows.length" :rows="rows" :cols="cols">
      <template #name="{ row }">
        <AppLink :to="`/geneset/${encodeURIComponent(row.id)}`">
          {{ row.name || row.id }}
        </AppLink>
      </template>
      <template #date="{ row }">
        <time v-if="row.date" :datetime="row.date" :title="row.dateLabel">
          {{ dateFormat.format(new Date(row.date)) }}
        </time>
        <template v-else>–</template>
      </template>
    </AppTable>

    <AppStatus v-if="store.state.metadataError || failed" status="warning">
      {{
        curatedRows.length
          ? "Showing the last available curated geneset examples."
          : "Curated geneset examples are unavailable."
      }}
    </AppStatus>
    <AppStatus
      v-else-if="loading && !rows.length"
      status="loading"
      aria-live="polite"
    >
      Loading curated geneset examples
    </AppStatus>
    <AppStatus v-else-if="!loading && !curatedRows.length" status="warning">
      No curated geneset examples found.
    </AppStatus>
    <AppStatus
      v-else-if="!loading && curatedRows.length < (sources?.length || 0)"
      status="warning"
    >
      Examples are unavailable for some sources.
    </AppStatus>
  </AppSection>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { mygeneset } from "@/api";
import {
  Geneset,
  getCuratedGenesetExamples,
  getUserCuratedExample,
} from "@/api/genesets";
import AppTable, { Col } from "@/components/AppTable.vue";
import AppStatus from "@/components/AppStatus.vue";
import { useStore } from "@/store";

const cols: Col[] = [
  { id: "name", key: "name", heading: "Geneset", width: "250px" },
  { id: "source", key: "sourceName", heading: "Source", width: "175px" },
  {
    id: "count",
    key: "count",
    heading: "Genes",
    width: "65px",
    align: "right",
  },
  { id: "date", heading: "Last updated", width: "135px" },
];
const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const toIsoDate = (date?: Date) =>
  date && Number.isFinite(date.getTime()) ? date.toISOString() : undefined;

interface SourceRow {
  id: string;
  name: string;
  count: number;
  sourceName: string;
  dateLabel: string;
  date?: string;
}

interface CachedExamples {
  savedAt: number;
  curated: SourceRow[];
  user?: SourceRow;
}

const cacheKey = `mygeneset:homepage-examples:${mygeneset}`;
const cacheLifetime = 15 * 60 * 1000;

function readCache(): CachedExamples | undefined {
  try {
    const saved: CachedExamples | null = JSON.parse(
      window.sessionStorage.getItem(cacheKey) || "null"
    );
    if (
      saved &&
      Date.now() - saved.savedAt < cacheLifetime &&
      Array.isArray(saved.curated)
    )
      return saved;
  } catch {
    // Live requests also work when browser storage is unavailable.
  }
}

function makeRow(
  { id, name, count }: Geneset,
  sourceName: string,
  dateLabel: string,
  date?: string
): SourceRow {
  return { id, name, count, sourceName, dateLabel, date };
}

const store = useStore();
const sources = computed(() => store.state.metadata?.curatedSources);
const cached = readCache();
const curatedRows = ref<SourceRow[]>(cached?.curated ?? []);
const userRow = ref<SourceRow | undefined>(cached?.user);
const loading = ref(true);
const userLoading = ref(true);
const failed = ref(false);

const rows = computed(() => {
  if (loading.value && !curatedRows.value.length && !store.state.metadataError)
    return [];
  return userRow.value
    ? [...curatedRows.value, userRow.value]
    : curatedRows.value;
});

watch(
  sources,
  async (sourceKeys, _previous, onCleanup) => {
    if (!sourceKeys) return;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    loading.value = true;
    failed.value = false;
    try {
      const examples = await getCuratedGenesetExamples(
        sourceKeys,
        controller.signal
      );
      if (controller.signal.aborted) return;
      curatedRows.value = examples
        .map((geneset) => {
          const source = geneset.source || "";
          const metadata = store.state.metadata?.curatedMeta[source];
          return makeRow(
            geneset,
            metadata?.name || source,
            "Source refreshed",
            toIsoDate(metadata?.uploaded)
          );
        })
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    } catch {
      if (!controller.signal.aborted) failed.value = true;
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  },
  { immediate: true }
);

const userRequest = new AbortController();
onMounted(async () => {
  try {
    const example = await getUserCuratedExample(userRequest.signal);
    if (userRequest.signal.aborted) return;
    if (example) {
      const updated = toIsoDate(example.updated);
      userRow.value = makeRow(
        example,
        "User Curated Source",
        updated ? "Geneset updated" : "Geneset created",
        updated ?? toIsoDate(example.created)
      );
    } else userRow.value = undefined;
  } catch (error) {
    if (!userRequest.signal.aborted) {
      userRow.value = undefined;
      console.error(error);
    }
  } finally {
    if (!userRequest.signal.aborted) userLoading.value = false;
  }
});
onUnmounted(() => userRequest.abort());

watch([loading, userLoading], ([curatedPending, userPending]) => {
  if (curatedPending || userPending || failed.value) return;

  const snapshot: CachedExamples = {
    savedAt: Date.now(),
    curated: curatedRows.value,
    user: userRow.value,
  };
  try {
    window.sessionStorage.setItem(cacheKey, JSON.stringify(snapshot));
  } catch {
    // The current table is already rendered when storage is unavailable.
  }
});
</script>
