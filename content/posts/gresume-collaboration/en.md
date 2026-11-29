---
title: Collaborative Form Fields and Rich Text
date: '2026-11-29T20:56:00+08:00'
duration: 7 min
---

Two browsers have the same GResume résumé open. The first project is called `UI Kit`. One editor adds `Web ` at the beginning while the other appends ` v2`. Once their copies exchange changes, both inputs read `Web UI Kit v2`. One editor then makes the word Button bold in the project description. The other editor shows **Button** too. The résumé preview may still show it in regular type.

The project name and description sit on the same form. The name goes straight into the Automerge document that holds the résumé. Tiptap handles the description, using Yjs to sync text and formatting with everyone in the session. Both paths use Supabase Realtime. The preview and PDF export read from the résumé document, so the rich-text editor also writes an HTML copy of the description back to its original form field.

<figure data-blog-figure="collaboration-architecture"></figure>

## Merging a project name in Automerge

When the owner first starts a session, GResume saves the résumé. A browser joining the session imports an authorized snapshot of that Automerge document. Both copies now share the history of the original `UI Kit`, so each editor can make insertions relative to the same text. [Importing the shared document](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### From a form value to a field operation

Typing `Web ` at the beginning of the name gives React Hook Form the whole value, `Web UI Kit`. Writing the entire project back at this point would include the last description this browser saw. That could overwrite an edit to the description in the other browser. Instead, `useResumeFormSync` compares the projects section in the store with the current form, field by field. Only the first entry’s `projectName` has changed. Its form path is `items.0.projectName`. The write plan prepends the section key and converts the index `0` to a number. This example shows the resulting operation.

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: 'Web UI Kit',
}
```

At that path, the executor finds the existing string `UI Kit` and passes the new value to Automerge’s `updateText`. The edit amounts to inserting four characters at the beginning. The other copy goes through the same calculation for the three characters in ` v2` at the end. Until the browsers exchange edits, the two inputs read `Web UI Kit` and `UI Kit v2`.

<figure data-blog-figure="concurrent-names"></figure>

Automerge’s `decodeChange` exposes the two insertion points. The `W` in the prefix refers to the start of the text, `_head`. The first space in the suffix refers to the element ID of the original `t`. The prefix moves `t` from the sixth character to the tenth. Its ID stays the same, so the space still lands after the same `t`. The example below keeps just the project name and runs locally.

```ts
import { next as A } from '@automerge/automerge'

// Both edits branch from the same document.
const base = A.from({ projectName: 'UI Kit' })
const host = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'Web UI Kit'),
)
const guest = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'UI Kit v2'),
)
A.merge(host, guest).projectName // 'Web UI Kit v2'
```

The same project also has dates. Merging two date selections character by character could produce a date neither editor picked. GResume enables `updateText` for specific free-text fields, including project and company names. It assigns dates, enum values and unregistered fields as whole values. Even for a project name, the executor assigns the entire new value if the field doesn’t already contain a string. [Field classification and write plans](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### The private inbox and the receiving editor’s caret

To get the prefix to the other browser, Automerge Repo produces a document sync message. GResume’s network adapter opens a private Supabase inbox for the connection, encodes the binary payload as Base64 and queues it for delivery. The queue can send a single message or batch up to 32. On receiving `automerge-sync`, the adapter checks the session and target, decodes the payload and hands it to the local Repo to merge. At this point the receiving document contains `Web UI Kit v2`, while the input still shows the locally typed `UI Kit v2`. [Network adapter and send queue](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

<figure data-blog-figure="inbox-handoff"></figure>

To bring the form up to date, the editor calls `setValue` only for the fields that changed. It sets `isResettingRef` to `true` during the write so the form subscription skips its usual write back. Otherwise the incoming prefix would look like fresh local input. [Applying remote changes to the form](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

Suppose the caret was at the bar in `UI| Kit v2`. Replacing the input value could send it to the end. The editor first records the selection, then compares the common prefix and suffix of the old and new strings. Here the whole old value is a suffix of the new one. The four characters in `Web ` move the caret from offset 2 to 6. On the next animation frame, if the project name still has focus, the editor puts the caret back at `Web UI| Kit v2`. [Mapping the caret offset](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## Syncing a bold mark with Yjs

The form initially stores the description as `<p>Button</p>`. Passing that HTML to `updateText` would let edits inside a tag merge just like edits to the text. Replacing the whole HTML string could discard a concurrent edit to the same paragraph. GResume uses Tiptap’s Yjs collaboration extension to apply a bold mark to the word Button. The form keeps its HTML representation for the preview.

### From a mark to the other editor

Each browser has its own `Y.Doc` for the session. Several rich-text fields can be open at once, so Tiptap uses the field path to bind each one to a named `Y.XmlFragment` in that document. The description here is `project_experience.items.0.projectInfo`, where `0` identifies the first project by its position. Bolding Button updates this fragment. The Yjs provider listens for `update` on the document, encodes the binary update as Base64 and broadcasts `yjs-update` on the channel for this résumé and session.

The receiving browser applies the update to its own `Y.Doc` with the line below. Its Tiptap editor is bound to the fragment with the same name and now displays **Button**.

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

Applying a remote update also triggers the local `update` listener. The third argument, `this`, identifies the provider as the origin. The listener returns when `origin === this`, which keeps the receiving editor from broadcasting the bold mark back. [Yjs messages and update origins](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### From a Yjs fragment to HTML for the preview

In the sequence below, the other editor receives the bold mark before the preview updates. Network delivery and the HTML write run independently. Their order depends on the connection and whether typing continues.

<figure data-blog-figure="rich-text-mirror"></figure>

Each Tiptap update schedules an HTML write. Further edits restart the timer. After a 300 ms pause the form reads the latest `editor.getHTML()` and writes `<p><strong>Button</strong></p>` to the Automerge field `projectInfo` as a single value. The preview, PDF export and history snapshots read the formatting from this field. When the editor unmounts, it flushes any pending write. [Writing the HTML mirror](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

During collaboration Tiptap ignores HTML coming back from the form. Otherwise an older copy could overwrite the bold mark it just received. As soon as the mirror updates, the preview can read the new value. Keeping that value for the next time the résumé opens also requires the owner to save the Automerge document to the cloud. A guest’s edits reach the owner through sync. [How the owner’s document is saved](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## Restoring the description after a reload

Reloading the page creates an empty `Y.Doc`. Once the new subscription succeeds, the provider broadcasts `yjs-sync-request`. Peers still in the session call `encodeStateAsUpdate` to package their current document state and send it back over `yjs-update`. Even if several peers reply, Yjs recognizes edits it has already applied. The restored paragraph contains just one copy of Button.

<figure data-blog-figure="rejoin-session"></figure>

Once the last member closes the page, there is no live copy to read. When the host resumes the session, the client waits briefly and checks for other members on the channel. If a peer is present, the host waits for it to sync. If the host is alone, it takes the HTML available in the résumé, parses it into ProseMirror nodes using the editor’s extensions, and fills any fragments that are still empty. The host also initializes the fragments when a session first starts. Guests skip this import. [Seeding and restoring rich text](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### What survives the session

During editing, a collaborator’s name and caret may appear just after Button. Yjs sends the name and position separately through `Awareness`. When that member leaves the channel, the receiving editor removes the caret using the departing client’s ID. The saved résumé carries none of that session state.

After the owner saves the document, both browsers can close the page. When the owner opens the résumé again, the project name should read `Web UI Kit v2`. If the saved `projectInfo` contains `<strong>`, the description restored from that HTML shows **Button** in bold. If the saved field still contains `<p>Button</p>`, it restores Button in regular type.
