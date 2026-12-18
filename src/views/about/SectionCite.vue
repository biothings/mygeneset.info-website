<template>
  <AppSection>
    <AppHeading level="2" link="cite">How to Cite</AppHeading>

    <p>
      If you use MyGeneset.info in your research, please cite both papers below.
    </p>

    <ol class="citations">
      <li v-for="citation in citations" :key="citation.doi" class="citation">
        {{ citation.authors }}.
        <AppLink :to="`https://pubmed.ncbi.nlm.nih.gov/${citation.pmid}/`">{{
          citation.title
        }}</AppLink
        >. {{ citation.publication }}. doi:
        <AppLink :to="`https://doi.org/${citation.doi}`">{{
          citation.doi
        }}</AppLink
        >.
      </li>
    </ol>

    <AppButton
      type="button"
      class="copy-button"
      :data-copied="copyLabel === 'Copied'"
      :title="
        copyLabel === 'Copy failed'
          ? 'Please select and copy the citations above.'
          : 'Copy both citations'
      "
      :aria-label="copyLabel"
      aria-live="polite"
      aria-atomic="true"
      fill="filled"
      :click="copyCitations"
    >
      <AppIcon icon="copy" />
      <span class="copy-label">
        <Transition name="copy-label" mode="out-in">
          <span :key="copyLabel" class="copy-label-text">{{ copyLabel }}</span>
        </Transition>
      </span>
    </AppButton>
  </AppSection>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";

const citations = [
  {
    authors:
      "Avila R, Rubinetti V, Zhou X, Hu D, Qian Z, Alvarado Cano M, Rodolpho E, Tsueng G, Greene C, Wu C",
    title:
      "MyGeneset.info: an interactive and programmatic platform for community-curated and user-created collections of genes",
    publication: "Nucleic Acids Res. 2023 Jul 5;51(W1):W350-W356",
    doi: "10.1093/nar/gkad289",
    pmid: "37070209",
  },
  {
    authors:
      "Xin J, Mark A, Afrasiabi C, Tsueng G, Juchler M, Gopal N, Stupp GS, Putman TE, Ainscough BJ, Griffith OL, Torkamani A, Whetzel PL, Mungall CJ, Mooney SD, Su AI, Wu C",
    title:
      "High-performance web services for querying gene and variant annotation",
    publication: "Genome Biol. 2016 May 6;17(1):91",
    doi: "10.1186/s13059-016-0953-9",
    pmid: "27154141",
  },
];

const citationsText = citations
  .map(
    ({ authors, title, publication, doi }) =>
      `${authors}. ${title}. ${publication}. doi: ${doi}.`
  )
  .join("\n\n");

const copyLabel = ref("Copy");
let copyResetTimer: number | undefined;

const copyCitations = async () => {
  window.clearTimeout(copyResetTimer);
  try {
    await navigator.clipboard.writeText(citationsText);
    copyLabel.value = "Copied";
  } catch {
    copyLabel.value = "Copy failed";
  }
  copyResetTimer = window.setTimeout(() => (copyLabel.value = "Copy"), 2000);
};

onBeforeUnmount(() => window.clearTimeout(copyResetTimer));
</script>

<style scoped lang="scss">
.citations {
  width: 100%;
  margin: 0;
  padding: 0 20px 0 45px;
  border: solid 1px $light-gray;
  border-radius: $rounded;
  background: $white;
  text-align: left;
  line-height: 1.7;
}

.citation {
  padding: 20px 0 20px 5px;
  overflow-wrap: anywhere;

  & + & {
    border-top: solid 1px $light-gray;
  }
}

.copy-button.button[data-size="fitted"] {
  min-width: 148px;
  min-height: 44px;
  padding: 8px 18px;
  background-color: $theme-light !important;
  transition: background-color 250ms ease, border-color 250ms ease;

  &[data-copied="true"] {
    background-color: $theme-pale !important;
    border-color: $theme-light;
  }
}

.copy-label {
  display: inline-grid;
  align-items: center;
  min-width: 4.5em;
  height: 1.5em;
  line-height: 1.5;
  text-align: center;
}

.copy-label-text {
  grid-area: 1 / 1;
}

.copy-label-enter-active,
.copy-label-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}

.copy-label-enter-from {
  opacity: 0;
  transform: translateY(3px);
}

.copy-label-leave-to {
  opacity: 0;
  transform: translateY(-3px);
}

@media (prefers-reduced-motion: reduce) {
  .copy-button.button[data-size="fitted"],
  .copy-label-enter-active,
  .copy-label-leave-active {
    transition: none;
  }
}
</style>
