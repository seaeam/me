---
title: GResume’s Declarative Template Engine
date: '2026-11-29'
duration: 10 min
---

I wanted to write a résumé once and try several layouts with my own work history. The first version of GResume had one layout and two samples, one for a new graduate and one for an experienced frontend developer. For the second layout, Classic Ribbon, I added five visual components for things like the page header, folded ribbons and entry titles. Designing another heading could mean shipping another frontend release.

I compared ten designs from Quanmin Jianli for the next batch. Blue Section Bars puts the date, role and company into three columns. Navy Sidebar puts personal details and skills in a column of their own. A local grid can handle the three-part heading. The sidebar raised a different question. When the work history spills onto a second page, what happens to the skills that ended halfway down the first?

That question shaped the engine. A template describes the regions on a sheet and how to lay out their contents. The editor supplies the fields. The paginator decides where each region breaks. All 100 GResume templates now use that same arrangement.

## From Template to Page

<figure data-blog-figure="architecture"></figure>

Opening an existing résumé brings together two inputs with different owners. The author owns the text, section order and appearance settings, down to the individual school name a reviewer commented on. The template supplies regions, layout nodes, styles and references to assets. A sample provides initial text when you create a résumé. When you switch layouts on an existing document, the text comes from that document.

The two inputs meet at `DeclarativeRenderer`. Its four props give a fairly compact description of what the engine needs to draw a page.

```tsx
<DeclarativeRenderer
  definition={definition}
  content={content}
  environment={environment}
  assetUrls={assetUrls}
/>
```

The renderer walks the nodes in `definition` and reads their fields from `content`. The `environment` resolves values such as font size and color. An image node looks up its asset ID in `assetUrls`. The visible sheets and the hidden document used for measurement get the same inputs. At this point the engine can lay out a continuous column of text. Its page count is still unknown.

### Template Versions and Resources

The catalog can put a new design at the top tomorrow. I still want to open an existing résumé in the version I chose yesterday. The catalog and the definition therefore have different lifetimes. A catalog entry can change its name, thumbnail or recommended sample. The résumé stores an exact binding. Here's the one for the first version of Navy Sidebar.

```json
{
  "source": "official",
  "templateId": "navy-sidebar",
  "templateVersion": 1
}
```

The loader checks memory, then IndexedDB. A second reader asking for the same version can reuse an in-flight request. The remote response carries the definition as a string. The loader hashes its UTF-8 bytes with SHA-256, checks the result against the envelope’s `content_hash`, then parses the JSON and verifies the template ID and version. Corrupt bytes, a different version and an unsupported definition are three distinct failures. The loader can evict a bad cached entry and fetch it again. If the pinned version remains unavailable, the reader gets an error and can retry that version.

## Field Bindings and Comment Anchors

Here's the node that lays out an entry title in Classic Ribbon.

```json
{
  "id": "experience-title",
  "type": "field",
  "binding": "item.title",
  "style": "entryTitle"
}
```

In a job entry it displays an employer. In an education entry the same node displays a school. The content adapter maps `companyName` and `schoolName` to `item.title`. That binding has a scope. An enclosing `repeat` walks `block.items` and supplies one `item` per iteration. Move the field node to the document root and validation catches the mistake. The validator and interpreter use the same binding registry, so adding a binding means specifying both its reader and where it can be used.

A string would suffice to draw the title. It wouldn't tell the editor which school a reviewer had commented on. The adapter builds comment anchors from the original document and carries the entry ID and field key into the projection. Two degrees from the same school can display identical text and still receive separate comments. The visible and hidden documents reuse this projection for the same immutable snapshot and reference date.

[![GResume’s editor showing the résumé preview beside the section-ordering panel](/media/posts/gresume-templates/editor.webp)](/media/posts/gresume-templates/editor.webp)

### The Layout Protocol

Definitions use `schemaVersion: 3` and the `declarative-page@1` render contract. The `document` nodes lay out a document, the `section` nodes lay out one section, and `contentByKind` supplies separate recipes for experience entries, rich text, skills and other block types. A region can override any of those recipes. A template can give main-column headings a ribbon and sidebar headings white type while both columns use the same recipe for an experience entry.

On reaching a `sections` node, the interpreter expands the sections assigned to that region. The block type determines which subtree to render. A `repeat` introduces the entry scope and a `field` reads a value from it. Each node can reference a named style. Styles in turn can reference tokens. For example, `contentSize` is 0.875 times the user's font size, and `primary` comes from the definition when the default theme is active. A font-size change reaches every node using that token. The paginator will see the new line heights.

There are limits to what a template can ask the runtime to do. Zod checks the shape of each node. A second pass walks the tree to check binding scopes, style and asset references, unique node IDs and section ownership. A pair of well-formed regions could otherwise both claim the skills section. A definition can have up to 512 nodes and nest 16 levels deep. The runtime also enforces a separate limit of 30,000 expanded nodes. A small `repeat` subtree in the definition can produce a large document in the hands of someone with a long work history.

## Resource and Pagination States

<figure data-blog-figure="runtime"></figure>

Suppose you open Navy Sidebar. The definition has arrived but one of its images is still downloading. `useResolvedResumeTemplate` continues to report `loading`. An asset failure can retry just the assets and reuse the validated definition. Once the resource is `ready`, the interpreter can draw the nodes. A line of text laid out in a fallback font, however, might take up two lines in the final font.

The paginator tracks its own transition from `measuring` to `ready`. It waits for the hidden document’s render tree, then for the required fonts and images. It samples region geometry and break positions on successive animation frames. Two matching layout signatures produce a snapshot. If the layout still hasn't settled after eight samples, measurement fails. The eight-frame limit starts after the assets have loaded.

Consider a collaborator adding a sentence while that measurement is running. The content version changes. A late result from the previous measurement can no longer publish its breaks. A `ResizeObserver` schedules new measurements when the source, a region or the viewport changes size. A `MutationObserver` watches the render tree and image sources. The editor can keep the last successful sheets on screen in the meantime, so the reader doesn't lose their scroll position. Applying the candidate or printing it requires a ready result for the current version.

## Paginating by Region

Blue Section Bars puts skills in the flow below the experience entries. Navy Sidebar assigns the section key `skill_specialty` to `sidebar` and gives `main` everything left over. The router filters the ordered section list for each region. Renaming a section preserves its assignment. Moving a section in the editor changes its order within the column. Exactly one region must accept `remaining`, which gives a newly added section somewhere to go.

<figure data-blog-figure="templates"></figure>

### Column Widths and Breakpoints

To determine the width of a region, the engine subtracts the page margins and the gap between columns, splits the remaining space according to the regions’ width weights, then subtracts each region’s own padding. The paginator needs this final width. A project description can gain two lines as soon as it lands in the narrower column.

The hidden document lays out a continuous flow in each region. The paginator collects candidate breaks from browser line boxes and elements that have to stay together. It discards cuts that would cross a line or the interior of an indivisible block. Starting at the top of a page, it takes the last legal break within the available height. That becomes the start of the next page. If it can't fit a complete break, it returns an error identifying the layout problem.

<figure data-blog-figure="page-slices"></figure>

Take the main column in the diagram. Each sheet has 100 units of usable height. The bottom of the first sheet would cut through a line, so the last legal break is at 92. Page two starts there and ends at 186. Its clipping window is 94 units tall, with the continuous content shifted up by 92. Page three picks up at 186 and runs to 241. The sidebar ended at 54. Its background continues down sheets two and three. The offsets here are illustrative integers. The engine uses the browser’s measured pixel values.

```ts
const pageCount = Math.max(
  1,
  ...measured.map((region) => region.segments.length),
)
```

The longer column determines the page count. Giving the main column the empty sidebar space on page two would change its line wrapping. The break at 186 would no longer tell us anything. I kept the region geometry fixed across sheets. An entry can continue on the next page in its own column. Text doesn't flow from the bottom of one column into the top of its neighbor.

### Print Validation

One Classic Ribbon résumé fitted on a single sheet in the editor, yet exporting it produced a warning that the print layout hadn't settled. The content was about 1097.55 px tall. The hidden measurement page gave it 1098.52 px. The on-screen sheet had a 1 px border. The print copy inherited that box model and lost a pixel at the top and bottom, leaving 1096.52 px.

The print stylesheet already removed the border. The timing mattered. `react-to-print` first copies the document into an iframe. GResume waits for the fonts and images in that copy, measures it again and checks the result before calling the browser’s print function. By the time `@media print` took effect, the check had already failed. Replacing the border with an inset stroke made the breaks agree.

Matching page counts could still hide a duplicated paragraph. The engine also checks the clip height, source offset and segment keys of each printed region. To inspect the actual PDF, I can extract page two and read its first line, then check whether the skills from page one have appeared a second time.

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

<figure data-blog-figure="pipeline"></figure>

## Switching and Sharing Templates

While the candidate is open, the editor keeps its binding in the switch dialog. Closing the dialog leaves the original document intact. Applying the candidate requires one more check. Does the preview belong to the document we're about to save?

`createTemplateSwitchContentKey` serializes the candidate binding, the reference date and the document snapshot with its old binding removed. Changing the font size, the text or the candidate changes this key. The layout signature describes the computed sheets. The content key identifies the candidate and input that produced them. Replacing a company name with another of exactly the same width could leave every break in place, but the previous preview still belongs to the old text.

Once the checks pass, the editor writes a single field, `templateBinding`. The undo record holds the previous and applied bindings and identifies the editing session. You can switch templates, add a paragraph and undo the switch without losing the new paragraph. Publishing a share has a different lifetime. The shared snapshot includes the definition and its asset manifest alongside the résumé and binding, with assets addressed by content hash.

## Extending the Catalog

A design that moves the header to the right, puts ribbons on headings and sends skills to a sidebar fits the existing primitives. Its author can publish a new definition, point a catalog entry at it and supply a thumbnail and sample reference. A design that flows text from the foot of the left column to the top of the right would need a protocol and paginator change. The current contract supports one or two independently paginated regions.

The catalog has 69 single-column and 31 two-column layouts. It displays twelve cards at a time and loads thumbnails as they approach the viewport. Opening a template can show a static first sheet while the editor loads the definition and paginates the sample. That distinction changed how I measured the wait. These are desktop medians for opening the default template, from three alternating runs of the old and new production builds under the same network and CPU limits.

| Time from opening the template to |  Before |   After |
| --------------------------------- | ------: | ------: |
| First static page visible         |  311 ms |   43 ms |
| First paginated sample ready      | 1028 ms | 1093 ms |

The static sheet appeared 268 ms earlier. In these runs the first real pagination actually took 65 ms longer. The 43 ms image is enough to help choose a design. To find out where the last line of your own résumé lands, the paginator needs your text, fonts and images.

[GResume on GitHub](https://github.com/506-fetl/resume)
