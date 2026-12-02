---
title: The Declarative Template System
date: '2026-12-02'
duration: 10 min
---

Staggered Record joined the GResume catalog in a release that added 37 templates and 74 preview images. The catalog grew from 63 templates to 100. Each of the 63 existing definitions still matched its pre-release hash. The frontend kept running the same build. [Release verification][release]

The browser had never seen Staggered Record before. How did it know to indent the second project entry by 28 px?

It already knew how to do everything the template asked. The author’s instructions amount to “Go through the projects in order and <mark data-ink="measure">leave 28 px on the left of every even-numbered entry</mark>.” The renderer can iterate over entries, tell odd from even, and set a margin. The new JSON definition combines those three operations into a layout.

Ask it to continue a paragraph from the bottom of the left column into the top of the right, though, and the renderer has no such operation. The distinction between designs that can ship as resources and <span data-ink="limit">designs that require a frontend change</span> runs through the whole system. You can follow it from a template’s first appearance in the catalog to the printed page.

## Design, content, and page breaks

### Where the data lives

GResume keeps the catalog, sample resumes, and the JSON for each template version in a Supabase database. The accompanying images live in object storage. The React application in the browser executes the template.

### The template binding

Opening an existing resume brings together two sets of data.

- The template version describes <span data-ink="anchor">how to lay things out</span>. It assigns sections to columns, chooses the field to use as a heading, and specifies where dates appear.
- The editor saves <span data-ink="edit">what goes on the page</span>. That includes the author’s entries, section order, visibility settings, and appearance preferences.

The link between them is the resume’s <code data-ink="anchor">templateBinding</code>. It records an exact template ID and version, such as `staggered-record@1`. Even if the catalog starts recommending version 2 next month, this resume will still request version 1.

### Rendering and pagination

First, the renderer combines the definition and the content into <span data-ink="measure">one continuous HTML document</span>. Then the paginator waits for fonts and images and measures the lines the browser actually laid out.

A template author can ask to keep a heading on the same page as the first line of the next paragraph. The page number of a particular project entry can only be worked out once the writer has supplied the text and the browser knows how much of it fits on each line.

Select a module in the diagram to see where its inputs come from and what consumes its output.

<figure data-blog-figure="template-system"></figure>

### Why use an interpreter?

When GResume added sidebars and photos, the team considered three approaches.

One was to give each design its own React components and CSS. The first template would be straightforward, and an unusual layout could be written directly. With dozens of templates, though, the rules for laying out an experience heading would be scattered across dozens of components. Every addition to the catalog would also need a frontend release.

At the other extreme, template authors could be allowed to change only colors, type sizes, and spacing. Those changes are cheap. But the old engine supported a single vertical flow of text. Painting the left side blue wouldn’t give the sidebar its own page breaks.

GResume took a third approach and added regions and independent pagination to the shared engine. A template declares which sections go into the sidebar and how wide it is. The engine routes the sections and <span data-ink="measure">implements pagination once, letting each region continue independently</span>.

That gives a template author more freedom than a color theme and less than handwritten CSS. After a template switch, comments can still find text by its field, and the print path can still measure each region. Neither module needs to recognize the name “Staggered Record.”

[Design alternatives and protocol changes][decision]

## Inside the template gallery

### Four kinds of data

Staggered Record appears as one card in the gallery. Behind the card are records that change at different times. Keeping them separate means revising a sample, recommending a newer template, and editing your own experience can happen independently.

| Data                                                                                          | Who writes it                                                                                                                    | Where it is used                                                                    |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| <i class="i-ph-squares-four" aria-hidden="true" data-ink="persist"></i> Catalog entry         | The maintainer lists the recommended template version, samples, and preview images.                                              | Browsing, filtering, and choosing a version for a new resume.                       |
| <i class="i-ph-stack" aria-hidden="true" data-ink="anchor"></i> Template definition           | The maintainer publishes immutable JSON under a template ID and version.                                                         | The editor resolves the binding to get layout rules, styles, and asset references.  |
| <i class="i-ph-images" aria-hidden="true" data-ink="measure"></i> Sample and first-page image | Samples are versioned independently. Each image is generated with a particular template, sample, appearance, and reference date. | The card displays the image. The full preview runs the template against the sample. |
| <i class="i-ph-file-text" aria-hidden="true" data-ink="edit"></i> User’s resume               | Creation writes the initial content, appearance, and binding. The editor handles subsequent changes.                             | Reopening, editing, switching templates, saving, and sharing.                       |

### Upload images first

The maintainer uploads the images to object storage, then reads them back through the CDN to verify them. Once the images are ready, the new template versions and their catalog entries are published in <mark data-ink="anchor">a single database transaction</mark>.

On the first attempt to publish those 37 templates, several concurrent database requests failed authentication. The asset table and the storage bucket had each gained 12 entries, while readers could still choose only <span data-ink="persist">the original 63 templates</span>. This ordering kept a half-published card out of the gallery. It also left the release tool with a job on retry. Object storage and the database have no shared rollback, so the tool had to recognize assets it had already uploaded.

<figure data-blog-figure="template-release"></figure>

[State of the interrupted release][release]

### Summaries and thumbnails

Opening the gallery doesn’t require the browser to lay out a hundred resumes. The list requests <span data-ink="measure">13 summaries</span> and displays 12 cards. The extra record tells it whether there’s another batch. It fetches thumbnails only for cards in or near the viewport. Opening a full preview is what triggers the request for the exact template definition, the selected sample, and its assets.

In a 1365 × 900 desktop viewport, switching to card thumbnails cut the download for the 9 images in or near the initial viewport from 1,765,686 bytes to <mark data-ink="measure">347,360 bytes</mark>. That’s bandwidth saved while browsing. The first full preview still has to load its resources and lay out the page.

<figure data-blog-figure="gallery-bytes"></figure>

[Catalog requests and image measurements][gallery]

### Three checks per template

The loader looks up the ID and version in memory, then in IndexedDB, and finally at the remote source. Once it has the raw string, it runs three checks.

1. Compute the SHA-256 hash of the <span data-ink="measure">UTF-8 bytes</span> and compare the digest with the expected hash.
2. Parse the JSON and check its declared <span data-ink="anchor">ID and version</span> against the request.
3. Validate node types, the scopes in which bindings appear, and the capabilities the engine supports.

Each catches a different failure. The hash can reveal corruption, but intact bytes can belong to the wrong version. A template with the right identity may still use <span data-ink="limit">a node the current engine can’t interpret</span>.

Concurrent reads of the same version share a request, and validated versions can be cached. The loader tracks each template version and sample version separately, so a failed sample request leaves the catalog available.

If you first open a template offline on a device with no cached copy, the preview shows a load error and offers a retry. Substituting another layout would make it look as if your saved resume had changed.

[Resource loader and cache][loader] · [Integrity check][envelope] · [Protocol validator][schema] · [Per-version loading state][status]

## What the editor writes

### Starting from a sample

The creation module copies the selected sample and assigns its entries fresh IDs belonging to the new resume. It writes the template’s <span data-ink="persist">default appearance and exact binding into the same snapshot</span>.

Start with the Frontend Developer sample, `frontend@2`, and you can replace its projects one by one with your own. The next time you open the resume, the editor reads your snapshot. A later release of the sample won’t overwrite what you’ve written.

[How the initial snapshot is built][create]

### Switching an existing resume

Switching takes a smaller write. Select Staggered Record and the candidate preview uses your own content, font size, and theme with the candidate definition. The editor still holds the original binding at this point.

Clicking Apply calls <code data-ink="edit">setTemplateBinding</code> only if the editing session, candidate version, and content used for the preview still match. Hide a project while the preview is open, for example, and its old <code data-ink="anchor">contentKey</code> no longer matches. The preview has to be recalculated with the current content. Undo likewise <mark data-ink="edit">restores only the previous binding</mark>. A project name edited in the meantime keeps its new value.

The write can be this small because the resume content never stored an instruction about how far its second entry should sit from the left edge.

<figure data-blog-figure="binding-change"></figure>

[What identifies a preview][switch-key] · [Applying and undoing a switch][switch]

## Rendering Loan Register

### Mapping form fields

When you change a project name in the form, how does the preview on the right draw the new heading? In `ResumeTemplateRuntime`, the definition and the content meet in these few lines. The React memoization wrapper is omitted here.

```tsx
const { content } = getTemplateProjection(data, projectionReferenceDate)
const environment = createTemplateStyleEnvironment(definition, appearance)

return (
  <DeclarativeRenderer
    definition={definition}
    content={content}
    environment={environment}
    assetUrls={assetUrls}
  />
)
```

At this point `content` has a different shape from the form. The editor stores a project name in `projectName` and an employer’s name in `companyName`. The content adapter knows both forms. In their respective experience blocks, it maps both fields to <code data-ink="anchor">item.title</code>. It also filters hidden entries and preserves each field’s identity.

Styles take a separate path. The <code data-ink="measure">environment</code> combines the author’s font size and theme color with the template styles. A field node reads from the content, a style lookup uses this environment, and an image node looks up its resolved asset.

That leaves room to rename a form field later. As long as the adapter preserves its meaning and identity, template authors can keep their existing definitions.

[Renderer entry point][runtime] · [Content adapter][adapter]

### Iterating over projects

Consider a fictional museum resume. Its Projects section lists Collection Cataloging, Loan Register, and Display Case Inspections, in that order. Staggered Record has a single `main` region. Here is the path through its definition.

1. The `sections` node in `document` iterates over the sections assigned to `main`.
2. When the `blocks` node in `section` reaches an experience block, the renderer takes the rules from `contentByKind.experience`.
3. A `repeat` node iterates over `block.items`, passing each visible entry and its position to the child nodes.
4. When a `field` node reads `item.title` on the second iteration, the text it gets is “Loan Register.”

[Rendering by region][root] · [Collection nodes][collections]

### When an entry changes parity

The container below handles even-numbered entries in the published definition. The excerpt keeps the four fields that determine the layout. The renderer expands its children only if the `when` condition is true. The name `entryEven` refers to a style in the same definition.

```json
{
  "id": "n-59",
  "type": "box",
  "style": "entryEven",
  "when": { "binding": "item.parity", "operator": "equals", "value": "even" }
}
```

<figure data-blog-figure="staggered-record"></figure>

Check “Hide Collection Cataloging” and watch the left border of Loan Register move 28 px to the left.

The form changed only the first entry’s `hidden` flag. The adapter now returns two visible entries instead of three, and Loan Register <mark data-ink="measure">moves from second to first in that list</mark>. The interpreter takes the odd-numbered branch. The 28 px of space that was on the left is now on the right.

The two branches use different nodes for the heading, `n-55` and `n-48` respectively. Both read the field <code data-ink="anchor">project_experience/loans/projectName</code>. A review comment stores that field key. Even after Loan Register moves to another subtree, the same comment still finds its heading.

[How parity is computed][bindings] · [How a field carries its comment key][fields]

### Testing both branches

Suppose a template author accidentally sets both branches to match odd-numbered entries. Each condition is valid in isolation. Only when the first entry renders do both subtrees try to register the same field as commentable text. The runtime reports <span data-ink="limit">multiple primary comment projections for the same field</span>.

Maintainers therefore need both a valid JSON definition and content that exercises each branch. Both official samples for Staggered Record contain only one project. Even if their first-page previews look perfect, neither tests the even-numbered branch.

[Runtime check for duplicate fields][renderer] · [The Frontend Developer sample’s first page][preview-image]

## Exports and share links

### Pagination and PDF

The browser now has a continuous document. The paginator waits for fonts to load and images to decode, then measures the available height, content height, and breakpoints for each region. It marks the current document ready when <mark data-ink="measure">two consecutive frames yield matching layout signatures</mark>.

PDF export copies the pages into a print iframe, measures the copy again, checks the clipping regions, and calls the browser’s print function.

Staggered Record has one column to measure. In a two-column template, each column continues onto subsequent pages independently. The longer column determines the page count. Both keep their declared widths, so when one column runs out of text, the other can’t flow into the space it leaves.

[When pagination is ready][paginate] · [Validating the print copy][print]

### Word

Word export also waits for the current document to be ready. It then takes HTML from the continuous document, removes decorative graphics, <span data-ink="persist">keeps the text and basic styling</span>, and generates a `.doc` file Word can open.

With the PDF, you can check which page Loan Register landed on against the preview. If you carry on editing the Word file, Word decides where the lines and pages break.

[Word export][export] · [Document conversion rules][word]

### Current and historical links

The share page uses the same renderer. What changes is the source of its inputs.

- A <span data-ink="persist">current-version link</span> reads the latest resume saved to the cloud when the reader opens it. The server loads the template named by that resume’s exact binding. Save after hiding Collection Cataloging, and the reader will see two projects the next time they open the link.
- A <span data-ink="anchor">historical link</span> reads the content snapshot, template definition, and asset manifest saved at publication. If all three projects were visible then, the reader still sees three.

<figure data-blog-figure="share-sources"></figure>

[Selecting the share data source][share-read] · [Loading the current version][live] · [Reading a historical release][history]

## Which layer changes?

### Versioning an indent change

To <span data-ink="measure">change the indent from 28 px to 40 px</span>, the maintainer can publish a new definition, regenerate its preview images, and have the catalog recommend the new version. The existing language can already express that change. Older resumes can still load the earlier design, provided its definition and referenced assets are kept.

`staggered-record@1` is the first version of this particular design. Its definition uses <code data-ink="anchor">schemaVersion: 3</code> and the `declarative-page@1` render contract. The current app implements only that protocol. The database may still hold definitions written for an older protocol. Keeping their version numbers can’t bring back the interpreter they need.

[Compatibility boundaries][maintenance]

### Adding a binding rule

Now suppose the author wants a different layout for every third entry. The existing `item.parity` binding distinguishes odd from even. The conditions the protocol accepts have <span data-ink="limit">no expression for taking the entry position modulo three</span>.

Maintainers have to decide whether that rule is worth making available to every template. If it is, the binding registry, validator, and interpreter all need to agree on its meaning. A JSON definition can use only the nodes, conditions, and styles the engine recognizes, so the new capability ships with the frontend.

[Supported nodes and styles][maintenance] · [Binding registry][bindings]

### Cross-column flow and print validation

Letting overflow text continue in the other column would mean <span data-ink="limit">changing both region pagination and print validation</span>. That’s the boundary we started with. A design assembled from operations the engine already supports can ship as a resource. A new operation requires a frontend change.

### Testing all 37 templates

All 37 templates could ship together because the browser already supported every operation they needed. The release record also shows where JSON validation stops. A validator can confirm that a definition follows the protocol. Only the browser laying out the text can tell where a line of Chinese will wrap.

Print verification covered <span data-ink="measure">169 scenarios</span>, including text that just filled a page and a two-column template where one side finished first. The maintainers also exported a PDF from the actual editor and checked the page count and the last paragraph. Sharing an engine saved them from writing 37 sets of components. They still had to see what each design did on page two.

[What the release verification covered][release]

## The 28 px indent

The browser had never seen Staggered Record, but it knew how to iterate over entries, test for even positions, and set a margin. That was enough to indent the second project by 28 px. The JSON supplied the arrangement. Whether the next design can ship as a resource comes down to whether the shared engine already knows the operations it calls for.

[release]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/superpowers/specs/2026-11-11-template-hundred-acceptance.md
[decision]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/superpowers/specs/2026-10-23-qm-hot-ten-templates-design.md
[gallery]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/superpowers/specs/2026-11-26-template-gallery-performance-acceptance.md
[loader]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/source/resource-loader.ts
[envelope]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/source/resource-envelope.ts
[schema]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/definition-schema.ts
[create]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/create/prepare.ts
[switch-key]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/pages/resume/editor/template-switch/utils.ts
[switch]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/pages/resume/editor/template-switch/store.ts
[runtime]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/ResumeTemplateRuntime.tsx
[adapter]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/content/adapt-sections.ts
[root]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/declarative-renderer/root/index.tsx
[collections]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/declarative-renderer/collections.tsx
[bindings]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/declarative/binding-registry.ts
[fields]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/fields/commentable-text/index.tsx
[renderer]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/declarative-renderer/renderer.tsx
[paginate]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/pagination/use-pagination-plan.ts
[print]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/pagination/use-resume-print.ts
[export]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/store/resume/export.ts
[word]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/store/resume/helpers/doc-html.ts
[share-read]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/supabase/functions/resume-share/public-read.ts
[live]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/supabase/functions/resume-share/live-source.ts
[history]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/supabase/functions/resume-share/repository.ts
[maintenance]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/resume-template-maintenance.md
[status]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/store/resume-template/index.ts
[preview-image]: https://bitxrpdtlohlnywgusfw.supabase.co/storage/v1/object/public/resume-template-previews/183f60254715880f766ed4eea9c792b6060f20234cb52892ff26ba6b4fb34097
