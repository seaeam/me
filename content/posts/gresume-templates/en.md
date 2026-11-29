---
title: Declarative Template Engine
date: '2026-11-29'
duration: 9 min
---

A data analyst’s résumé lists SQL and Python below a warehouse stocktake project (`仓库盘点`). Switch from <span class="mono">Blue Section Bars</span> to <span class="mono">Navy Sidebar</span> and the skills move left. The project stays on the right. Suppose its description fills the first page. Page two picks up at `列出盘点差异` (“list inventory discrepancies”), with only the navy background on the left.

The stocktake is still the same project entry after the switch. What changes is the width available for its description and where that description can break. GResume stores the two inputs separately. The template’s JSON assigns sections to columns and specifies how to draw each entry. The résumé supplies the project name, description and skills. One interpreter takes both inputs and lays out each column at its full length. The preview and PDF then break those columns along the lines the browser actually drew.

<figure data-blog-figure="architecture"></figure>

## The template version and the résumé

The original samples for a recent graduate and a frontend developer shared a layout. Classic Blue and Gold added five visual components for elements such as the header, folded ribbons and entry headings. A similar approach covered much of what turned up in ten layouts from Quanmin Jianli: a grid could arrange a three-part heading, and several designs could share a skill bar. The navy sidebar exposed a different problem. On page two the left column might already be out of skills while the right still had half a stocktake description to go. Another visual component wouldn’t say which line to resume. Each column needed its own page breaks.

There’s little reason to compute those breaks just to show a thumbnail. The catalog has 100 templates, 69 single-column and 31 double-column. It shows 12 cards at a time and loads their thumbnails as they near the viewport. Opening a card shows a static first page until the paginated sample is ready. In three pairs of desktop runs with the default template, the old and new production builds used the same recorded resources, fixed network latency, a 1.5 MiB/s bandwidth limit and 2× CPU throttling. Median time to the static first page fell from 311 ms to 43 ms. Completing pagination went from 1028 ms to 1093 ms. The earlier first look accounts for the improvement readers see. [Template preview implementation](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/template/components/preview-workspace)

Selecting Navy Sidebar makes `navy-sidebar@1` the candidate for the stocktake résumé. The loader first checks memory and IndexedDB. On a miss it fetches the definition from Supabase, sharing one read among concurrent requests for that version. Before parsing the JSON it checks the raw text’s SHA-256 digest against `content_hash`. It then verifies the template ID, version and layout protocol. If that exact version is unavailable, the picker offers a retry. Closing it at this point leaves Blue Section Bars in place. [Template resource loader](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/source)

The other input comes from the résumé open in the editor. Here are the relevant fields from the example, with each paragraph of the description shortened to its opening words: check the stock ledger, list discrepancies, and prepare a recount list. GResume copies sample content once when it creates a résumé. On a template switch it reads the description from the current project’s `projectInfo` field.

```json
{
  "skill_specialty": {
    "skills": [
      { "entryId": "s1", "label": "SQL", "proficiencyLevel": "熟练" },
      { "entryId": "s2", "label": "Python", "proficiencyLevel": "良好" }
    ]
  },
  "project_experience": {
    "items": [
      {
        "entryId": "p1",
        "projectName": "仓库盘点",
        "projectInfo": "<p>核对账面库存</p><p>列出盘点差异</p><p>生成复盘清单</p>"
      }
    ]
  }
}
```

### Field keys and entry IDs

The interpreter can’t lay out these two sections directly. Skills live under `skills`, projects under `items`, and their entries have different shapes. The content adapter takes visible sections in résumé order and turns the skills into a block with `kind: "skills"`. For `s1`, `field.text` holds “SQL · 熟练” (proficient) and `field.nodeKey` holds `skill_specialty/s1/skill`. Projects yield an `experience` block instead. For entry `p1`, `projectName` becomes the title and the description carries both the HTML from `projectInfo` and its corresponding field.

Consider a comment on the name `仓库盘点`. It points to `project_experience/p1/projectName`. Moving the title to the other side of the dates, or adding a second project with the same name, still leaves that key pointing to `p1`. The measurement and preview pages can also reuse the field mapping when they share a résumé snapshot and reference date. [Content adapter](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/content/adapt-sections.ts)

## Assigning sections to columns

Once the fields are ready, which column gets them? Blue Section Bars has one main column for every section. Navy Sidebar explicitly assigns `skill_specialty` to `sidebar` in `page.regions`, but the main column says only `remaining`. To work out what remains, the engine collects the explicitly assigned section keys in `assigned` before running this filter.

```ts
return sections.filter((section) =>
  region.sections === 'remaining'
    ? !assigned.has(section.key)
    : region.sections.includes(section.key),
)
```

For this résumé, the set includes `skill_specialty` and excludes `project_experience`. The sidebar gets the skills and the main column gets the stocktake project. The call to `filter` preserves the original section order. The validator requires exactly one region to take the remaining sections and rejects a template that assigns the same key twice. [Section routing](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/declarative/page.ts)

<figure data-blog-figure="templates"></figure>

### How a repeat node renders SQL

The interpreter starts with the region’s `document` tree, using the template-wide tree if the region has no override. A `sections` node walks the sections assigned to that column and renders each one using the `section` layout. A `blocks` node then looks up the layout for each type of content. Here is a minimal, text-only example of what the template can put in `contentByKind.skills` for the sidebar.

```json
{
  "id": "skill-list",
  "type": "repeat",
  "source": "block.items",
  "layout": "stack",
  "children": [{ "id": "skill-name", "type": "field", "binding": "item.field" }]
}
```

The `repeat` node loops over the two skills. On the first pass, `item.field` gives it “SQL · 熟练”. On the second it gets “Python · 良好” (“good”). A template that draws skill bars can read `item.percentage` from the same entries. The two proficiency levels map to 80 and 65 respectively. The right column uses `contentByKind.experience`. When it reaches `p1`, a field node reads **仓库盘点** from `item.title` and a rich-text node takes the project description from `item.description`. [Node interpreter](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/runtime/declarative-renderer)

[![GResume’s editor showing the résumé preview and section-ordering panel](/media/posts/gresume-templates/editor.webp)](/media/posts/gresume-templates/editor.webp)

The binding `item.field` has a value only in the scope of a skill entry. Move that field node to the document root and the `declarative-page@1` validator rejects the definition. The validator and renderer consult the same table of bindings. A definition can contain up to 512 nodes nested at most 16 levels deep. The expanded tree has a separate limit of 30,000 nodes, since a single `repeat` in the definition can produce many entries.

## Paginating each column

At this point the full project description runs down the right column in one continuous piece. It may already wrap differently even though the text hasn’t changed. For example, the engine resolves `contentSize` to 0.875 times the user’s font size. Increasing that size can turn a single line of the stocktake notes into two. The paginator therefore needs the lines the browser drew at this particular width and font size.

### Measuring columns and finding breaks

The engine subtracts the gap between columns from the available width on the A4 page, divides the rest according to the template’s column weights, then takes off each column’s left and right padding. The browser lays out the full length of each column at that width on a hidden measurement page. For each run of text, `Range.getClientRects()` returns the rectangles it occupies. The top and bottom of each line are possible breaks. The paginator discards breaks that would cut through another line, an image or an element that must stay in one piece. It takes the last valid break that fits on the page and reports an error if none fits. [Page break calculation](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/utils/boundaries.ts)

<figure data-blog-figure="page-slices"></figure>

Each page in the diagram has 100 units of usable height. Both columns count from their own origin. The main column is 241 units tall. A cut at 100 would cross a line of the project description, so page one ends at the last valid break, 92. In principle the next page could reach 192, but its last valid break is at 186. Page two therefore has a clipping window `186 - 92 = 94` units tall, with the contents shifted up by 92. Page three takes 186–241. These are illustrative coordinates. In the editor the browser supplies measurements in pixels.

Measured on the same scale, the sidebar runs out of skills at 54. The longer main column still needs three pages, so the sidebar on page two has a zero-height text window over its usual background. Giving that empty space to the main column would change the wrapping after `列出盘点差异`. The measured breaks at 92 and 186 would no longer refer to the same lines. That’s why the column keeps its original width.

### Waiting for fonts, images and a stable layout

The preview may already show `仓库盘点` while the Apply button is still disabled. The resource state reaches `ready` when the interpreter has the definition and its required assets. The paginator also needs the render tree to be ready, fonts to have loaded and images to have decoded. A break measured at 92 in a fallback font might run through the middle of a line in the final font.

<figure data-blog-figure="runtime"></figure>

To tell when the layout has settled, the paginator compares region dimensions, text positions and break signatures across consecutive frames. It publishes a result after two matching frames and reports an error if they still differ after eight. If a required template image failed, a retry can reload the assets and reuse the definition that already passed validation.

If a collaborator adds a sentence to the stocktake description while the paginator is working, that measurement is now out of date. The preview can keep the last successful layout on screen to preserve the scroll position. Edits to the text, changes in region dimensions or a new image source trigger another measurement. Applying the template and printing both wait for a result that matches the current résumé. [Pagination state](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-pagination-plan.ts)

## Applying, sharing and printing a template

A text edit can escape even that check. Suppose `仓库盘点` (warehouse stocktake) becomes `门店盘点` (store stocktake) and the titles occupy exactly the same width. Every line break still matches, but the preview has the old name. The picker builds a `contentKey` from the candidate binding, the reference date and the résumé snapshot without its old binding. Clicking Apply recalculates the key from the current document. Only a match lets the picker write the candidate to `templateBinding`. Undoing the switch later restores that one field, keeping any intervening edits to the stocktake notes. [Template switch content key](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/template-switch/utils.ts)

That binding tells the editor which version of the definition to load the next time the résumé opens. The history view takes both the text and the binding from the selected snapshot. Publishing a share also saves the template definition and a manifest of assets identified by their content hashes. An old link can still show the published layout after the catalog starts recommending a newer version.

### A one-pixel border in the print copy

For PDF export, `react-to-print` copies the résumé into an iframe. The engine waits for that copy’s fonts and images, measures its layout again, then checks each region’s boundary keys, clip height and content offset on every page. In the example, the right column on page two should have a clip height of 94, with the top of the content 92 units above the window. The engine calls the browser’s print function after those checks pass. [Print validation](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/validate-print.ts)

One résumé in Classic Blue and Gold barely fit on a single page. Its content was about 1097.55 px tall, with 1098.52 px available in the measurement area. The print copy inherited the preview’s 1 px border. Losing a pixel at the top and bottom left only 1096.52 px. The `@media print` rule removed the border, but the browser hadn’t entered print mode when the dimensions were checked. An inset stroke preserved the border’s appearance and brought the two measurements back into agreement. [Checks before the call to print](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-resume-print.ts)

<figure data-blog-figure="print-sequence"></figure>

The exported PDF gives a separate check on the two-column example. The main column on page two should start with `列出盘点差异`, the first words after the break. SQL and Python belong only in the first page’s sidebar.

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

<figure data-blog-figure="pipeline"></figure>

## The limits of the template protocol

In the finished résumé, “SQL · 熟练” appears on the left of page one and the stocktake description resumes at `列出盘点差异` on page two. Moving the skills back to the main column only takes a template edit: remove `skill_specialty` from the sidebar list and `remaining` will pick it up. Letting the description run from the bottom of the left column into the right column on the same page would take a change to the paginator. The current protocol supports one or two regions that each continue on the next page. An offset of 92 says where to resume only in the main column at its measured width.
