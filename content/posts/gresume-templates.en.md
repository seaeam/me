---
title: GResume’s Declarative Template Engine
date: '2026-11-29'
duration: 8 min
---

Watch the two skills in this résumé. In Blue Section Bars, TypeScript and CSS appear below the project history. Switch to Navy Sidebar and those same two entries move into the left column.

<figure data-blog-figure="templates"></figure>

This is the interaction I wanted when I started GResume. Once I'd written my résumé, I wanted to try layouts with my own experience in them. The first version had one layout for both the graduate and experienced frontend samples. For the second, Classic Ribbon, I added five visual components for the header, folded ribbons and entry headings. A new design could easily mean another frontend release.

I compared ten designs from Quanmin Jianli before building the next batch. A local grid could handle a three-part heading, and several templates could share a skill meter. The sidebar raised a harder question. Suppose the right column contains a project called `UI Kit` with a description long enough to run onto the next page. Page two should carry on with the description. The skills on the left have already appeared. Getting that right means assigning content to columns first, then finding a separate set of breaks for each column.

## The Inputs to a Template Switch

Opening Navy Sidebar records `navy-sidebar@1` as the candidate in the switch dialog. Close the dialog now and the résumé still uses Blue Section Bars. To draw the candidate preview, the editor needs two inputs.

The first is the résumé being edited. Here's an excerpt from the example we'll follow. The project description lives in `projectInfo` on the same entry. The skill levels below are the values stored by GResume.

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

The other input is the template definition. Its JSON can assign skills to the sidebar and give project titles a named style. Neither TypeScript nor UI Kit has to appear in it. I can publish a new layout independently, and a user can edit a project without touching the layout. The catalog is free to recommend a newer version while an existing résumé continues to request its saved ID and version.

<figure data-blog-figure="architecture"></figure>

The loader checks memory and then IndexedDB for that version. If it needs to fetch it, concurrent readers can share the request. The loader hashes the bytes of the downloaded content, checks the SHA-256 digest against `content_hash`, then parses the JSON and validates the ID, version and layout contract. An unavailable `navy-sidebar@1` leaves the editor with a retry. Substituting a different design would let someone confirm a layout they never chose.

## TypeScript in the Sidebar

First the engine needs to decide where the skills belong. Navy Sidebar assigns the section key `skill_specialty` to `sidebar` in `page.regions`. The `main` region takes what's left. The routing code filters the sections once per region. Here `assigned` contains the keys explicitly claimed by any region.

```ts
return sections.filter((section) =>
  region.sections === 'remaining'
    ? !assigned.has(section.key)
    : region.sections.includes(section.key),
)
```

For our two sections, that sends skills to the left and project history to the right. Rename “Skills” to “Toolbox” and the key is still `skill_specialty`. Filtering also preserves the order the author chose in the editor. The contract requires exactly one region to take `remaining` and rejects definitions in which two regions claim skills. A missing or duplicated section is a template error the engine can catch before anyone opens the preview.

### From a Skill Entry to Visible Text

Routing gives the skills section a column. To put TypeScript in that column, the content adapter turns the skills list into a block of kind `skills`. For entry `s1`, the field holds the text `TypeScript · 熟练` and a key pointing back to the original field, `skill_specialty/s1/skill`.

The template supplies a layout for this block in `contentByKind.skills`. Here's a minimal example that renders just the text.

```json
{
  "id": "skill-list",
  "type": "repeat",
  "source": "block.items",
  "layout": "stack",
  "children": [{ "id": "skill-name", "type": "field", "binding": "item.field" }]
}
```

The interpreter reaches `repeat` and walks the current block’s items. On the first pass, `item` is the entry for `s1`. Its child reads `item.field` and renders “TypeScript · 熟练”. On the second pass, the very same child renders “CSS · 良好”. A design with a skill meter can add a node that reads `item.percentage`. The template chooses what to draw next to the label. The editor still owns the proficiency value.

On the right, the project has block kind `experience`. A `sections` node expands the project section, `blocks` selects `contentByKind.experience`, and `repeat` walks the project entries. For `p1`, the adapter maps `projectName` to `item.title` and `projectInfo` to `item.description`. The first field produces the heading **UI Kit**. The second supplies the rich text that follows it.

Suppose a reviewer had commented on the project name. The editor can still find that field by `project_experience/p1/projectName`. It doesn't matter whether the template puts the name to the left or right of the dates, or whether the author adds a second project with the same name. The comment belongs to `p1`. The measurement document and the preview can also reuse the field projection for the same immutable résumé snapshot and reference date.

[![GResume’s editor showing the résumé preview and the section-ordering panel](/media/posts/gresume-templates/editor.webp)](/media/posts/gresume-templates/editor.webp)

### The Layout Protocol

At this point `DeclarativeRenderer` can produce two continuous columns. It gets nodes from `definition`, fields from `content`, style values from `environment` and image URLs from `assetUrls`. If the project description uses the `contentSize` token, its font size is 0.875 times the user's base size. A larger setting might add a line to UI Kit’s description. Nothing in the definition says which line belongs on page two.

The `declarative-page@1` contract uses one binding registry for validation and rendering. Move the `item.field` node to the document root and validation fails. There is no current skill in that scope. The engine also checks style names, asset references and node IDs. A definition can have up to 512 nodes and nest 16 levels deep. A separate budget caps the expanded tree at 30,000 nodes. The two nodes in our skills example stay the same size in the definition. At render time, the interpreter creates one field for every skill the author adds.

## Paginating by Region

The right column now contains the full UI Kit description. To find the first line of page two, the engine needs the final column width and font. It takes the available page width, subtracts the gap, divides the remaining space according to the regions’ width weights, and subtracts each region’s padding. In a hidden measurement document, the browser lays out each column from beginning to end at that width.

The paginator uses DOM ranges to read the actual text line boxes. Their top and bottom edges supply candidate breaks. A cut through another line, an image or an indivisible element is ruled out. From the current page start it takes the last legal break that fits. If none fits, measurement returns an error.

<figure data-blog-figure="page-slices"></figure>

Take the main column in the diagram. Each résumé page has 100 units of usable height, and the column runs from 0 to 241. A cut at 100 would split a line of the project description. The last legal break is at 92, so page one shows 0–92. Page two starts at **92** and can run to **186**. The renderer makes a clipping window 94 units tall and shifts the continuous content up by 92. Page three then shows 186–241. These integers make the example easy to trace. The engine uses pixel values measured by the browser.

The sidebar finishes at 54 and needs just one segment. The main column needs three, so the résumé has three pages. The navy background continues on pages two and three. The skills appear once. Widening the right column to use the empty space would rewrap the description and invalidate the breaks at 92 and 186. That's why I kept the same column widths on every page.

### Resource and Pagination States

On opening the preview, you might already be able to read “UI Kit” while Apply is still waiting. Once the template definition and its required assets arrive, the resource is `ready` and the interpreter can produce the nodes. The paginator may still be `measuring`. If it measured the break at 92 in a fallback font, the final font could put a line right across that position.

<figure data-blog-figure="runtime"></figure>

The paginator waits for the render tree, fonts and images, then samples the layout on animation frames. Two consecutive matching signatures for the geometry and breaks produce a snapshot for the current content version. If the layout still hasn't settled after eight samples, measurement fails. An asset download failure has its own retry, which can reuse the validated definition.

Now suppose a collaborator adds a sentence to UI Kit while measurement is running. That creates a new content version. The old measurement can finish, but it can't publish its result. The editor can keep the last successful résumé preview on screen to preserve the reader’s scroll position. Changes to the text, a region’s dimensions or an image source trigger a new measurement. Applying or printing has to wait for the current result.

## Switching and Sharing Templates

Once the end of the project description fits on page three, clicking Apply writes just `templateBinding` back to the résumé. The skills and project `p1` have stayed in their original collections throughout the preview. Reopen the résumé and they appear in different columns because the editor now loads the Navy Sidebar definition.

Before committing the switch, the dialog checks a `contentKey` made from the candidate binding, the reference date and the résumé snapshot with its old binding removed. It computes the key again from the live document. A collaborator might replace a project name with another of exactly the same width. Even if the breaks stay put, the old preview belongs to different content. Undoing the switch restores just the binding, so a sentence added after the switch survives the undo. Publishing a share also freezes the definition and the manifest of assets addressed by content hash, so the viewer can open the layout used at publication.

### Print Validation

When this résumé is exported, page two of the main column still has to start at 92. Neither skill should show up again on the left. `react-to-print` copies the résumé into an iframe. The engine waits for the fonts and images in that copy, measures it again, and checks each region’s clip height, source offset and segment keys on every page. Only then does it call the browser’s print function.

That check once caught a Classic Ribbon résumé that just fitted on one page. Its content was about 1097.55 px tall, with 1098.52 px available in the measurement document. The preview had a 1 px border. The print copy inherited it and lost a pixel at each end, leaving 1096.52 px. The print stylesheet already removed the border, but the size comparison ran before the call to print. An inset stroke gave the preview its edge without changing its dimensions.

To check the actual PDF, I can extract page two on its own. For our example I'd look for the continuation of the project description on the right and check for any repeated TypeScript or CSS on the left.

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

<figure data-blog-figure="pipeline"></figure>

## Extending the Catalog

Of the 100 templates in the catalog, 69 have one column and 31 have two. The list shows twelve cards at a time and fetches thumbnails as they near the viewport. In a desktop comparison of opening the default template, I alternated the old and new production builds under the same network and CPU limits. Across three runs, the median time to see a static first page fell from 311 ms to 43 ms. The first paginated sample took 1093 ms, up from 1028 ms. A thumbnail helps pick a design. Finding the last line of your own project still takes a pass through the engine with your text.

If the next layout moves skills back into the main column, its author can change the region assignment and publish a new version. The existing field nodes and paginator already handle it. If a design calls for UI Kit to flow from the foot of the left column into the top of the right column on the same page, that requires a change to the paginator. The current contract gives each of its one or two regions an independent flow across pages.

[GResume on GitHub](https://github.com/506-fetl/resume)
