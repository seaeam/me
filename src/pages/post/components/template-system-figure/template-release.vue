<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const labels = {
  zh: {
    interrupted: '发布中断',
    committed: '事务已提交',
    assets: '本批新增预览图',
    catalog: '公开目录总数',
    images: '张',
    templates: '套',
    note: '12 张图已入库时，读者仍只能选原来的 63 套。新版本与目录一起提交后，新增的 37 套才出现。',
  },
  en: {
    interrupted: 'Release interrupted',
    committed: 'Transaction committed',
    assets: 'Preview images added in this release',
    catalog: 'Templates in the public catalog',
    images: 'images',
    templates: 'templates',
    note: 'With 12 new images in storage, readers could still choose only the original 63 templates. The 37 additions appeared once the versions and catalog entries were committed together.',
  },
}

const copy = computed(() => labels[props.locale])
</script>

<template>
  <table class="release-matrix">
    <thead>
      <tr>
        <td></td>
        <th scope="col">
          <i class="i-ph-pause-circle" aria-hidden="true" />
          {{ copy.interrupted }}
        </th>
        <th scope="col">
          <i class="i-ph-check-circle" aria-hidden="true" />
          {{ copy.committed }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">
          <i class="i-ph-images" aria-hidden="true" /> {{ copy.assets }}
        </th>
        <td>12 {{ copy.images }}</td>
        <td>74 {{ copy.images }}</td>
      </tr>
      <tr>
        <th scope="row">
          <i class="i-ph-squares-four" aria-hidden="true" /> {{ copy.catalog }}
        </th>
        <td>63 {{ copy.templates }}</td>
        <td>100 {{ copy.templates }}</td>
      </tr>
    </tbody>
  </table>
  <p class="fig-detail system-note">
    {{ copy.note }}
  </p>
</template>

<style scoped>
.release-matrix {
  width: calc(100% - 3rem);
  margin: 1rem 1.5rem 1.25rem;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0.32rem;
  text-align: center;
}
.release-matrix th,
.release-matrix td {
  padding: 0.5rem 0.35rem;
}
thead th,
tbody th {
  font-size: 0.85rem;
  font-weight: 500;
}
tbody th {
  text-align: start;
}
thead th:nth-child(2) {
  color: var(--post-apricot);
  border-bottom: 2px dashed currentColor;
}
thead th:last-child {
  color: var(--post-mint);
  border-bottom: 2px solid currentColor;
}
tbody td {
  background: var(--surface);
  font-size: clamp(1.05rem, 3vw, 1.5rem);
  font-variant-numeric: tabular-nums;
}
tbody tr:last-child td:last-child {
  color: var(--post-mint);
  background: color-mix(in srgb, currentColor 8%, var(--paper));
}
@media (max-width: 580px) {
  .release-matrix {
    width: calc(100% - 1.4rem);
    margin-inline: 0.7rem;
  }
}
</style>
