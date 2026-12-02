<script setup lang="ts">
import GitHubProject from '../github-project/index.vue'
import { vLiveIssues } from '@/directives/live-issues'
import { vContentLinks } from '@/directives/content-links'
import type { BlogFigure, MarkdownContent } from '@/lib/markdown-content'

defineSlots<{
  figure?(props: { figure: BlogFigure }): unknown
  productKeys?(props: { html: string }): unknown
}>()

defineProps<{ content: MarkdownContent; liveIssues?: boolean }>()
</script>

<template>
  <template v-for="(section, index) in content.sections" :key="index">
    <div
      v-if="'html' in section"
      v-content-links
      v-live-issues="liveIssues"
      class="prose markdown-section"
      v-html="section.html" />
    <slot
      v-else-if="'figure' in section"
      name="figure"
      :figure="section.figure" />
    <slot
      v-else-if="'productKeys' in section"
      name="productKeys"
      :html="section.productKeys">
      <div class="prose markdown-section" v-html="section.productKeys" />
    </slot>
    <GitHubProject
      v-else
      v-bind="section.project"
      :snapshot="section.snapshot"
      :source="content.source" />
  </template>
</template>
