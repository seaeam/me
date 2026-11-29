---
title: Collaborative Form Fields and Rich Text
date: '2026-11-29T20:56:00+08:00'
duration: 7 min
---

Two people edit a résumé project named `排班系统` (shift scheduling). One adds `门店` (store) at the start while the other appends `试点版` (pilot). Once the edits reach the other browser, both inputs read `门店排班系统试点版`. Then the collaborator makes `换班审批` (“shift swap approvals”) bold in the project description. The host may see those four characters in bold in the editor and still see plain text on the résumé beside it.

Putting the editor next to the preview explains the delay. The preview always reads from the Automerge résumé document, which is where the project name lives. The bold edit starts in Tiptap. The other editor can render the mark as soon as it arrives over Yjs, but the preview and PDF need Tiptap to convert the formatted text to HTML and write it back to the résumé. Both kinds of updates travel over Supabase Realtime.

<figure data-blog-figure="collaboration-architecture"></figure>

## Merging a project name in Automerge

For two people to edit opposite ends of a name, their browsers need to agree on which characters they started with. The owner saves the résumé when starting the first session. The joining browser then imports an authorized snapshot of the Automerge document, so both copies of `排班系统` have the same editing history down to the individual character. [Importing the shared document](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### From a form value to a field operation

Type `门店` at the start of the name and React Hook Form gets the entire string `门店排班系统`. Saving the whole project entry at this point would also write the last description this browser saw, potentially overwriting the other person’s work. Instead, `useResumeFormSync` compares the form with the projects section in the store, field by field. Only `items.0.projectName` differs. The write plan prepends the section key and converts the index `0` to a number, producing the operation shown here.

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: '门店排班系统',
}
```

The plan carries the whole name, but `updateText` compares it with the existing `排班系统` and finds just two characters to insert at the start. On the other browser the difference is the three characters `试点版` at the end. Before the edits travel, the two inputs read `门店排班系统` and `排班系统试点版`.

<figure data-blog-figure="concurrent-names"></figure>

Running `decodeChange` on the two edits shows how the suffix finds its place. The first character of the prefix, `门`, points to the start of the text (`_head`). The first character of the suffix, `试`, points to the element ID of `统`, the last character in the original name. Adding `门店` shifts `统` from fourth to sixth without changing that ID. The suffix still lands after the same character. The project name alone is enough to run the example locally.

```ts
import { next as A } from '@automerge/automerge'

// Both edits branch from the same document.
const base = A.from({ projectName: '排班系统' })
const host = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], '门店排班系统'),
)
const guest = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], '排班系统试点版'),
)
A.merge(host, guest).projectName // '门店排班系统试点版'
```

The name can accept edits at both ends because each character can be inserted independently. Treat the project dates the same way and two people choosing different dates could end up with one neither picked. GResume therefore enables `updateText` only for registered free-text fields such as project and company names, and only once a string exists for it to compare against. Dates, enums and unregistered fields are assigned whole. [Field classification and write plans](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### The private inbox and the receiving editor’s caret

The snippet gives both copies directly to `merge`. Across two browsers, Automerge Repo has to send the edits first. Its network adapter opens a private Supabase inbox for the connection, encodes the binary sync messages as Base64 and queues them. It can send one message at a time or batch up to 32. On arrival, the adapter checks the session and target of `automerge-sync`, then hands the decoded message to the local Repo. The receiving document now has the prefix `门店`. The input still shows the local edit, `排班系统试点版`. [Network adapter and send queue](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

<figure data-blog-figure="inbox-handoff"></figure>

To bring that prefix into the input, the editor calls `setValue` for the changed field. This also wakes the form subscription. Setting `isResettingRef` to `true` during the refill tells the subscription that the edit came from the other browser, so it can skip the write back. [Applying remote changes to the form](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

The text is now right, but replacing an input value can send the caret to the end. Suppose it started here: `排班|系统试点版`. Before replacing the text, the editor records offset 2 and compares the common prefix and suffix of the old and new names. The entire old name is a suffix. The two extra characters `门店` move the offset to 4. On the next animation frame, if the input still has focus, the caret returns to the same character it followed before: `门店排班|系统试点版`. [Mapping the caret offset](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## Syncing a bold mark with Yjs

Move the caret into the project description and the same character-level merge runs into trouble. The form stores `<p>换班审批</p>`. Applying bold changes none of those four characters, only their formatting. Merging HTML as text could split the tags themselves. Replacing the whole paragraph could erase a concurrent edit to its words. Tiptap records the bold mark in a Yjs fragment and keeps an HTML copy in the form for the preview.

### From a mark to the other editor

All rich-text fields in the session share a `Y.Doc` in each browser. To tell the fields apart, Tiptap binds each one to a named `Y.XmlFragment`. The first project’s description gets the name `project_experience.items.0.projectInfo`. Applying bold to `换班审批` in this fragment produces a Yjs `update`. The provider encodes its binary payload as Base64 and broadcasts `yjs-update` on the channel for this résumé and session.

Once the other browser applies the message to its own `Y.Doc`, Tiptap reads the matching fragment and displays **换班审批**. There’s a catch: applying an incoming edit also fires the local document’s `update` event. The receiving code uses the last argument to record where the edit came from.

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

Here `this` is the provider that received the message. When the local listener sees `origin === this`, it returns without broadcasting the same bold mark back to the sender. [Yjs messages and update origins](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### From a Yjs fragment to HTML for the preview

The host editor now shows `换班审批` in bold. Inspect `projectInfo`, which feeds the preview beside it, and it may still contain `<p>换班审批</p>`. The sequence follows those two views from the moment the guest applies bold until the preview catches up. The guest’s own HTML write timer also runs independently of network delivery. Which finishes first depends on the connection and whether typing continues.

<figure data-blog-figure="rich-text-mirror"></figure>

That gap comes from the way Tiptap schedules the write. Each update restarts the timer. After a 300 ms pause, `editor.getHTML()` returns `<p><strong>换班审批</strong></p>`, and the form writes it to Automerge as a single field value. The preview can now read the bold mark from `projectInfo`. The PDF and history snapshots get their formatting from the same field. If the editor unmounts before the timer fires, it flushes the pending write immediately. [Writing the HTML mirror](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

Writing to the form sends the field value back to the editor. During collaboration Tiptap keeps reading its Yjs fragment and ignores that incoming HTML, or a late copy could overwrite the bold mark it just received. The preview has caught up at this point. Keeping the change after the page closes still requires the owner to save the Automerge document to the cloud. A guest’s edits reach the owner through sync. [How the owner’s document is saved](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## Restoring the description after a reload

Suppose the last save still had `换班审批` in plain text and the collaborator added the bold mark afterwards. The host reloads the page and gets an empty `Y.Doc`. Once subscribed, the provider broadcasts `yjs-sync-request` to ask the channel for a copy. Whether anyone answers determines where the reopened editor gets those four characters.

- **A peer is still online.** The peer packages its current document with `encodeStateAsUpdate` and replies over `yjs-update`. The host recovers the bold mark. Even if two peers reply, Yjs applies each edit only once.
- **The host is alone.** After a short wait, the host checks for other members. With no one to answer, it parses the résumé’s available HTML into ProseMirror nodes using the editor’s extensions and fills only the fragments that are still empty. This restores the plain text from the last save.

<figure data-blog-figure="rejoin-session"></figure>

The host also initializes a new session from existing HTML. Guests skip that import. [Seeding and restoring rich text](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### What survives the session

While a peer is online, a named caret can appear just after `换班审批`. Yjs sends the name and caret separately through `Awareness`. When the peer leaves the channel, the receiving editor removes that caret by client ID. Its position never enters the saved résumé.

Close both browsers and reopen the owner’s saved résumé. The project name reads `门店排班系统试点版`. For the description, the saved `projectInfo` tells the story: `<p><strong>换班审批</strong></p>` restores the bold text, while `<p>换班审批</p>` restores plain type. Seeing a live edit in the other browser is only part of the journey. Reopening it later depends on the HTML write and the document save.
