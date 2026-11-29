---
title: Declarative Template Engine
date: '2026-11-29'
duration: 9 min
---

In the <span class="mono">Blue Section Bars</span> template, TypeScript and CSS appear below the projects on a résumé. Switch to <span class="mono">Navy Sidebar</span> and both skills move to the left. Suppose the description of a project called UI Kit runs onto a second page. The navy background continues down the left side, the skills appear only on page one, and the right column picks up where the description left off.

GResume stores the layout separately from the résumé. A JSON template specifies which column gets each section and how to lay out its entries. The résumé supplies the skills and project description, along with a key identifying each field. An interpreter brings the two together to produce a continuous column of content for each region. The paginator measures each column at its final width. The editor preview and PDF use the resulting page breaks.

<figure data-blog-figure="architecture"></figure>

## The template version and the résumé

The original samples for a recent graduate and a frontend developer shared one layout. The second template, Classic Blue and Gold, needed five visual components for elements including the header, folded ribbons and entry headings. Comparing ten layouts from Quanmin Jianli turned up several variations that a common set of components could handle. A grid could arrange the three parts of an entry heading, for instance, and several designs could use the same skill bar. The navy sidebar raised a different problem. By the time UI Kit continued on the next page, the other column had run out of skills. Each column needed to keep track of its own position, a pagination rule that would work for other two-column designs as well.

The catalog contains 100 templates, 69 with one column and 31 with two. It shows 12 cards at a time and loads thumbnails as they near the viewport. Opening a template brings up a static image of the first page while the engine paginates the sample résumé. In a desktop test with the default template, the median time to see the static page fell from 311 ms to 43 ms. The median time to the first complete pagination pass went from 1028 ms to 1093 ms. Three pairs of runs alternated the old and new production builds, using the same recorded resources, fixed network latency, a 1.5 MiB/s download limit and 2× CPU throttling. [Template preview implementation](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/template/components/preview-workspace)

Selecting Navy Sidebar makes `navy-sidebar@1` the candidate in the template picker. The loader looks for that version in memory and IndexedDB. If it needs to fetch the definition from Supabase, concurrent requests for the same version share a download. The loader computes the SHA-256 digest of the raw text, compares it with `content_hash`, then parses the JSON and checks the template ID, version and layout protocol. If the loader can’t retrieve that exact version, the picker offers a retry. Closing the picker at this point leaves Blue Section Bars in place. [Template resource loader](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/source)

The other input comes from the résumé open in the editor. Here are the relevant fields from the example, with the long description omitted. GResume copies sample content once when it creates a résumé. On a template switch it reads the description from the current project’s `projectInfo` field.

```json
{
  "skill_specialty": {
    "skills": [
      { "entryId": "s1", "label": "TypeScript", "proficiencyLevel": "熟练" },
      { "entryId": "s2", "label": "CSS", "proficiencyLevel": "良好" }
    ]
  },
  "project_experience": {
    "items": [{ "entryId": "p1", "projectName": "UI Kit" }]
  }
}
```

### Field keys and entry IDs

The content adapter takes the visible sections in résumé order. Skills and projects have different structures in the form. After adaptation, the skills block has `kind: "skills"`. Entry `s1` has the text “TypeScript · 熟练” (“proficient”) in `field.text` and `skill_specialty/s1/skill` in `field.nodeKey`. The project block has the kind `experience`. For entry `p1`, the adapter maps `projectName` to the title and pairs the HTML from `projectInfo` with the corresponding field in the description.

The project name has its own comment key. For UI Kit, `project_experience/p1/projectName` still identifies the same field if the title moves to the other side of the dates or a second project is also called UI Kit. The measurement and preview pages can reuse this field mapping when they have the same résumé snapshot and reference date. [Content adapter](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/content/adapt-sections.ts)

## Assigning sections to columns

Blue Section Bars puts every section in the main column. In Navy Sidebar, `page.regions` assigns `skill_specialty` to `sidebar` and gives the main column a rule of `remaining`. The engine collects all explicitly assigned section keys in a set called `assigned`. Then each column filters the list of sections.

```ts
return sections.filter((section) =>
  region.sections === 'remaining'
    ? !assigned.has(section.key)
    : region.sections.includes(section.key),
)
```

For this résumé, the set includes `skill_specialty` and excludes `project_experience`. The sidebar gets the skills and the main column gets the section containing UI Kit. The call to `filter` preserves the original section order. The validator requires exactly one region to take the remaining sections and rejects a template that assigns the same key twice. [Section routing](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/declarative/page.ts)

<figure data-blog-figure="templates"></figure>

### How a repeat node renders TypeScript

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

The `repeat` node loops over the two skills. On the first pass, `item.field` gives it “TypeScript · 熟练”. On the second it gets “CSS · 良好” (“good”). A template that draws skill bars can read `item.percentage` from the same entries. The two proficiency levels map to 80 and 65 respectively. The right column uses `contentByKind.experience`. When it reaches `p1`, a field node reads **UI Kit** from `item.title` and a rich-text node takes the project description from `item.description`. [Node interpreter](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/runtime/declarative-renderer)

[![GResume’s editor showing the résumé preview and section-ordering panel](/media/posts/gresume-templates/editor.webp)](/media/posts/gresume-templates/editor.webp)

The binding `item.field` has a value only in the scope of a skill entry. Move that field node to the document root and the `declarative-page@1` validator rejects the definition. The validator and renderer consult the same table of bindings. A definition can contain up to 512 nodes nested at most 16 levels deep. The expanded tree has a separate limit of 30,000 nodes, since a single `repeat` in the definition can produce many entries.

## Paginating each column

The right column now contains the full UI Kit description, still in one piece. Line wrapping depends on the font and the available width. The interpreter resolves the template’s style variables against the user’s settings. If the template uses `contentSize` for its body text, for example, the engine sets it to 0.875 times the user’s chosen font size. Increasing that setting can turn one line into two.

### Measuring columns and finding breaks

The engine subtracts the gap between columns from the available width on the A4 page, divides the rest according to the template’s column weights, then takes off each column’s left and right padding. The browser lays out the full length of each column at that width on a hidden measurement page. For each run of text, `Range.getClientRects()` returns the rectangles it occupies. The top and bottom of each line are possible breaks. The paginator discards breaks that would cut through another line, an image or an element that must stay in one piece. It takes the last valid break that fits on the page and reports an error if none fits. [Page break calculation](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/utils/boundaries.ts)

<figure data-blog-figure="page-slices"></figure>

Each page in the diagram has 100 units of usable height. Both columns count from their own origin. The main column is 241 units tall. A cut at 100 would cross a line of the project description, so page one ends at the last valid break, 92. In principle the next page could reach 192, but its last valid break is at 186. Page two therefore has a clipping window `186 - 92 = 94` units tall, with the contents shifted up by 92. Page three takes 186–241. These are illustrative coordinates. In the editor the browser supplies measurements in pixels.

The sidebar ends at 54 and needs just one segment. The longer list of segments determines the page count, so the résumé has three pages. On page two the sidebar’s clipping window has zero height, and the navy background still fills the column. Giving that space to the right column would rewrap the description. The breaks at 92 and 186 would no longer line up with the same text. Each page therefore keeps the same column widths.

### Waiting for fonts, images and a stable layout

The preview may already show UI Kit while the Apply button is still disabled. The resource state reaches `ready` when the interpreter has the definition and its required assets. The paginator also needs the render tree to be ready, fonts to have loaded and images to have decoded. A break measured at 92 in a fallback font might run through the middle of a line in the final font.

<figure data-blog-figure="runtime"></figure>

The paginator samples the layout on successive animation frames. It publishes the result once the dimensions, text geometry and break positions have the same signature on two consecutive frames. If they still differ after eight frames it reports an error. If a required image fails to load, the loader can retry the assets and reuse the validated definition.

If a collaborator adds a sentence to UI Kit while the paginator is working, that measurement is now out of date. The preview can keep the last successful layout on screen to preserve the scroll position. Edits to the text, changes in region dimensions or a new image source trigger another measurement. Applying the template and printing both wait for a result that matches the current résumé. [Pagination state](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-pagination-plan.ts)

## Applying, sharing and printing a template

Two versions of a résumé can have identical page breaks and different text. Renaming UI Kit to something of exactly the same width would leave the old name in the preview. The picker builds a `contentKey` from the candidate template binding, the reference date and the résumé snapshot with its old binding removed. Clicking Apply makes the picker recompute the key from the current document. Only a match lets it write the candidate to `templateBinding`. Undoing the switch restores that one field, preserving any edits made to the project description since. [Template switch content key](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/template-switch/utils.ts)

Reopening the résumé loads the definition for its saved template ID and version. A history preview takes both the content and the template binding from the selected revision. Publishing a share link also saves the résumé content, template definition and a manifest that refers to assets by content hash. The link still opens the published version if the catalog later recommends a newer one.

### A one-pixel border in the print copy

For PDF export, `react-to-print` copies the résumé into an iframe. The engine waits for that copy’s fonts and images, measures its layout again, then checks each region’s boundary keys, clip height and content offset on every page. In the example, the right column on page two should have a clip height of 94, with the top of the content 92 units above the window. The engine calls the browser’s print function after those checks pass. [Print validation](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/validate-print.ts)

One résumé in Classic Blue and Gold barely fit on a single page. Its content was about 1097.55 px tall, with 1098.52 px available in the measurement area. The print copy inherited the preview’s 1 px border. Losing a pixel at the top and bottom left only 1096.52 px. The `@media print` rule removed the border, but the browser hadn’t entered print mode when the dimensions were checked. An inset stroke preserved the border’s appearance and brought the two measurements back into agreement. [Checks before the call to print](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-resume-print.ts)

<figure data-blog-figure="print-sequence"></figure>

The exported PDF gives a separate check on the two-column example. Page two should pick up exactly where page one left off in the UI Kit description. TypeScript and CSS belong only in the first page’s sidebar.

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

<figure data-blog-figure="pipeline"></figure>

## The limits of the template protocol

The example résumé runs to three pages. TypeScript appears in the sidebar on page one, and the UI Kit description continues in the main column on page two. Removing `skill_specialty` from the sidebar’s section list moves TypeScript back to the main column. The `remaining` rule picks it up. That change can ship on its own as a new template version. A design that let the UI Kit description flow from the bottom of the left column into the right column on the same page would require a change to the paginator. The current protocol supports one or two regions, each continuing on the next page. The offset of 92 on page two refers to a position in the original main column alone.
