---
title: 'Why a Two-Column Resume Has an Empty Left Column'
date: '2026-11-29'
duration: 9 min
---

Switch a data analyst’s resume from Blue Section Bars to Navy Sidebar. SQL and Python move to the left, and the Warehouse Stocktake project stays on the right. On page two, the left column is a solid strip of navy. The right column picks up where page one left off, with <span data-ink="persist">the line “List inventory discrepancies”</span>.

Did the paginator miss something? Or should two columns never have flowed down the page together in the first place?

To answer that, it isn't enough to stare at the template's colors and borders. We have to start from the text page two actually picks up and trace backwards. First, where page two's numbers come from. Then, going back, how content is divided between the two columns when you switch templates. Then how the browser measures break points. And finally how we confirm that the printed page hasn't quietly changed.

## Page Two Starts at 92

### Finding This Page's Start and End

In the figure below, select page two. Above the line “List inventory discrepancies” you'll see the main-column range <mark data-ink="measure">92–186</mark>. In this example a page holds at most 100 units, yet this page uses only 94.

<figure data-blog-figure="page-slices"></figure>

The main column is 241 tall in total. The first cut could have fallen at 100, but that lands right in the middle of a line of text, so it has to back up to 92. Page two is counted from 92 and can extend at most to 192; the last legal break point within that range is 186.

So the paginator gives page two a window `186 - 92 = 94` tall and shifts the column's content up by 92. The first line that shows through is exactly “List inventory discrepancies”. Page three picks up 186–241.

The numbers here are integers to make the walkthrough easy; what's actually measured are pixels in the browser.

### Why the Left Column Can't Lend Out Its Empty Space

The left column runs the same algorithm and ends at 54. Page two still keeps the navy background, but the window that shows the left column's content is 0 tall, so what you see is an empty column.

Could the left side's blank space be lent to the right side? No. Once the right column gets wider, the project description may re-wrap, and the 92 and 186 we just computed no longer hold. The current protocol supports one or two regions, and each region <strong data-ink="measure">continues onto the next page independently, within its own column width</strong>. The right column carrying on downward doesn't mean the two columns share one flowing text box.

## Where the Content Goes When You Switch Templates

### Load the Template, Then Verify It

When you pick Navy Sidebar, the editor has two things in hand: the resume being written, and the candidate template at version `navy-sidebar@1`.

The loader checks memory and IndexedDB first. Only if the version isn't cached does it download from Supabase, and concurrent requests for the same version share a single download.

Once the file arrives, it isn't rendered right away. The loader first checks the raw text's SHA-256 against `content_hash`, then checks the ID, version and layout protocol. If loading fails, you can retry from the panel, or close the panel and keep using the original Blue Section Bars.

Source: [Template resource loader](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/source)

<figure data-blog-figure="architecture"></figure>

### The Template Has No Content

The template definition contains the layout. “Warehouse Stocktake” belongs to the resume. The sample project was copied into the resume when it was created, so switching templates lays out <span data-ink="persist">whatever the author has written since</span>.

Here are two skills and one project from the sample resume. The proficiency labels are translated for this example, and each project paragraph is shortened to its opening words.

```json
{
  "skill_specialty": {
    "skills": [
      { "entryId": "s1", "label": "SQL", "proficiencyLevel": "Proficient" },
      { "entryId": "s2", "label": "Python", "proficiencyLevel": "Good" }
    ]
  },
  "project_experience": {
    "items": [
      {
        "entryId": "p1",
        "projectName": "Warehouse Stocktake",
        "projectInfo": "<p>Check the stock ledger</p><p>List inventory discrepancies</p><p>Prepare a review checklist</p>"
      }
    ]
  }
}
```

### Content Is First Organized into Blocks

Skills live under `skills`, and project entries under `items`. The content adapter takes the visible sections in the resume's original order and organizes them into blocks.

Skills become blocks with `kind: "skills"`. The first skill's `field.text` is “SQL · Proficient” and its `field.nodeKey` is `skill_specialty/s1/skill`.

Project entries become `experience` blocks: `p1`'s title comes from `projectName`, and the description keeps the HTML of `projectInfo`, likewise carrying its field information.

### Field Keys Travel with the Content

Why does every block carry a field key as well? Because comments use it to find their way back to where they were.

Suppose a reviewer left a comment on the title “Warehouse Stocktake”. After a template switch, the title might move from the left of the date to the right, and another project with the same name might appear on the page. As long as this title's field key is still `project_experience/p1/projectName`, <span data-ink="anchor">the comment returns to the original title</span> and doesn't land on some other “Warehouse Stocktake”.

If the measurement page and the preview page use the same snapshot and the same reference date, they can also share this content mapping.

Source: [Content mapping](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/content/adapt-sections.ts)

## How Content Is Divided Between the Two Columns

### How SQL Ended Up in the Left Column

Blue Section Bars has a single main column. Navy Sidebar's `page.regions` instead writes `skill_specialty` into the <code data-ink="persist">sidebar</code> allocation list, and gives the main column only <code data-ink="measure">remaining</code>.

First, every explicitly allocated section is collected into `assigned`. What's left is just one round of filtering:

```ts
return sections.filter((section) =>
  region.sections === 'remaining'
    ? !assigned.has(section.key)
    : region.sections.includes(section.key),
)
```

The section holding SQL is already assigned to the sidebar. `project_experience`, which holds “Warehouse Stocktake”, isn't named anywhere, so it falls into the main column. `filter` keeps the sections in their original order.

The protocol adds two more constraints: exactly one region must receive <code data-ink="measure">remaining</code>, and two regions may not name the same section.

Source: [Column allocation rules](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/declarative/page.ts)

<figure data-blog-figure="templates"></figure>

### Each Column Renders by Its Own Rules

Each column starts from its own `document` node tree; only when it has no definition of its own does it fall back to the template's tree. `sections` iterates over the sections assigned to that column, and `section` decides how each section is laid out. Only when it reaches `blocks` does the interpreter look up the matching node by block type.

Take the left column: if all it draws is the text of two skills, `contentByKind.skills` can be very short:

```json
{
  "id": "skill-list",
  "type": "repeat",
  "source": "block.items",
  "layout": "stack",
  "children": [{ "id": "skill-name", "type": "field", "binding": "item.field" }]
}
```

The first time through, `repeat` reads `item.field` and gets “SQL · Proficient”; the second time it gets “Python · Good”. To draw skill bars instead, `item.percentage` on the same entries would give 80 and 65.

On the right, `contentByKind.experience` pulls “Warehouse Stocktake” out of `item.title` and hands `item.description` to the rich-text node.

Source: [Node interpreter](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/runtime/declarative-renderer)

[View the original GResume editor screenshot showing the resume preview and section order (Chinese interface).](/media/posts/gresume-templates/editor.webp)

### Why You Can't Just Move a Node Anywhere

Try moving the `field` node above straight to the document root. There is no skill being iterated there, so naturally there is no `item.field` either, and the `declarative-page@1` validator rejects the definition.

The validator and the renderer share the same binding table. A definition can have at most 512 nodes and 16 levels of depth. A single `repeat` can expand into many entries, but the total node count after expansion has its own cap of 30,000.

## How the 92 Break Point Is Measured

### Reusable Components Can't Make Pagination Decisions

Page headers, folded-corner color ribbons and experience headings can all be built as reusable components. Classic Blue-Gold was made by adding five visual components on top of the layout that the early fresh-graduate and front-end-developer sample resumes share. Compared against the ten layouts of Everyone’s Resume, three-column headings can be assembled with a grid, and skill bars can be shared too.

But in two columns, the skills on the left have long since finished drawing while half a description remains on the right. Adding yet another visual component still can't tell you which line the description should break at. To find a boundary like 92, you have to actually lay the content out first, using the final layout.

### Work Out Each Column's Line Width

Start from the usable width of an A4 page and subtract the column gap. Then distribute the remaining width by region weight, and finally subtract the left and right padding from each column. A hidden measurement page lays out both columns at exactly those widths.

Font size has to match the final output too. For example, `contentSize` resolves to 0.875 times the user's font size, and the same stocktake sentence can wrap onto an extra line if the font is one size larger.

### Then Find Break Points from the Text's Actual Edges

`Range.getClientRects()` returns the rectangles a piece of text actually occupies on each line. The top and bottom edge of every line can be a candidate break point; if the horizontal line at that point would cut through another piece of text, an image or an unsplittable element, the candidate is discarded.

Within the current page's height, <strong data-ink="measure">the paginator takes the last legal break point</strong>. Only if none fits does it report an error.

Source: [Break points and range computation](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/utils/boundaries.ts)

### First Page First, Full Layout Later

In the template gallery, the first page sometimes shows up before the paginator has everything it needs for measuring.

At acceptance time, the catalog held 100 templates: 69 single-column and 31 two-column. Cards are shown in batches of 12, and thumbnails load only when they get close to the viewport. Open a detail page and what appears first is a static first page of the sample resume; only a little later is it swapped for the real, pageable content.

| Preview time (median)             | Old build | New build |
| --------------------------------- | --------: | --------: |
| Static first page visible         |    311 ms |     43 ms |
| Full sample resume first laid out |   1028 ms |   1093 ms |

These numbers come from the default template. On desktop, three rounds of old and new production builds were run alternately, replaying the same set of assets. Baseline network latency was 65 ms, download speed was capped at 1.5 MiB/s, and the CPU was slowed down 2×. Template requests got an extra 220 ms, and images an extra 80 ms.

The static first page arrives much sooner, <span data-ink="measure">311 ms down to 43 ms</span>, but finishing the full pagination for the first time <span data-ink="limit">takes 65 ms longer</span>.

Source: [Template preview implementation](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/template/components/preview-workspace), [Template gallery measurement notes](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/docs/superpowers/specs/2026-11-26-template-gallery-performance-acceptance.md)

### Wait for Fonts, Images and Layout to Settle

Back to the editor where the template is being switched. Even once the template resources are marked `ready`, you can't immediately print the page in front of you. If the fallback font is slightly narrower than the final one, the 92 we just computed may land in the middle of a line of text.

So the paginator first waits for the render tree to be ready, fonts to load and images to decode. It then compares region sizes, text positions and break points across two adjacent frames. Only when <strong data-ink="anchor">two measurements agree</strong> does it publish the pagination result. It waits at most eight frames, and if things are still changing after that, it reports an error. If what failed is a required image, a retry can reuse the template definition that has already been validated.

<figure data-blog-figure="runtime"></figure>

### While Editing, Keep the Old Pages Until the New Ones Are Ready

While the author is still editing the resume, the pages from the last successful layout can stay on screen so the scroll position doesn't jump. Changes to the content, region sizes or image sources trigger a new measurement. Applying a template and printing both wait until the current resume has been laid out.

Source: [Pagination state](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-pagination-plan.ts)

## Measure Once More Before Printing

### Before Applying a Template, Confirm the Content Hasn't Changed

Even if the breaks match, the content may have changed. Rename “Warehouse Stocktake” to “Store Stocktake”. Both titles can fit on the same line, so the breaks can stay exactly where they were while the preview still shows the old name.

The panel generates a <code data-ink="anchor">contentKey</code> from the candidate template, the reference date, and a resume snapshot with the old template binding removed. When you click “Apply”, it computes the key again from the current content; only if the two match is <code data-ink="anchor">templateBinding</code> written. Undoing the template switch later restores only that field, so any description text added in the meantime stays in the content.

Source: [Content check at switch time](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/template-switch/utils.ts)

### History Versions Carry Their Template with Them

The next time the resume is opened, the binding tells the system which template version to fetch. The history page reads the content and the binding from the chosen snapshot. Sharing also saves the template definition of that moment, along with a manifest of assets referenced by content hash, so even if the catalog later changes its recommended template, an old share link still lays out the resume the way it was published.

### The Print Copy Isn't the Preview Page

When exporting a PDF, `react-to-print` copies the resume into an iframe. That copy has a layout of its own. Once the fonts and images there are ready, it has to be measured again, and then each column is checked page by page for its start and end keys, clipping height and content offset.

Take the page from earlier: on page two, the right column should be 94 tall, and the top of the content should sit 92 above the window. Only when everything matches does the browser's print get called.

Source: [Print copy validation](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/validate-print.ts)

### A Single Border Changes the Available Height

<span data-ink="limit">A single 1 px border</span> is enough to make the pre-print check fail.

For one “Classic Blue-Gold” resume, the content is about 1097.55 px tall and the measurement area is 1098.52 px, just enough for one page. But the print copy inherited the border from the preview, taking 1 px at the top and 1 px at the bottom, leaving only 1096.52 px for the content, and the page no longer fit.

`@media print` does remove the border, but when the check runs, the browser hasn't entered print mode yet. Later, the page edge was changed to an inner outline that takes up no space, and only then did the two measurements finally agree.

Source: [Measurement and call order before printing](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-resume-print.ts)

<figure data-blog-figure="print-sequence"></figure>

### After Exporting, Spot-Check Page Two

After exporting the two-column version, you can use `pdftotext` to extract page two on its own and check the text at the page break:

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

In the opening example, you should be able to read “List inventory discrepancies” on page two, and you should not find the SQL and Python from page one's left column.

If you want the skills to go on the right instead, just remove `skill_specialty` from the sidebar's allocation list, and <code data-ink="measure">remaining</code> will pick it up. But if you want the same passage of text to continue from the bottom of the left column into the right column on the same page, editing the allocation list won't do it; the paginator would need a new cross-column flow rule.

<figure data-blog-figure="pipeline"></figure>

## Back to Page Two

Now we can answer the opening question. Page two's left column is empty not because the paginator dropped SQL and Python, but because the skills section already finished on page one, and the two-column protocol lets the project description in the right column keep flowing downward within its own width.

The right column starts at 92 because any earlier cut would slice through a line of text, and it stops at 186 because that is the last complete, legal break point on this page.

Neither number is hard-coded in the template. Change the content, column width, font size, fonts or images, and the line breaks can move with them. That's why a finished layout on screen isn't enough, and <strong data-ink="measure">the print iframe has to be measured again</strong>. From content mapping through layout measurement and pagination state to print validation, every step exists to make sure the same text still lands where it should after switching templates, turning pages and printing.
