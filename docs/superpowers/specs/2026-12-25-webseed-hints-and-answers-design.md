# WebSeed: hints and answers

Status: approved design, 2026-12-25. Main spec: `2026-12-17-webseed-design.md`. Builds on the guided instructions (`2026-12-23-webseed-guided-instructions-design.md`).

## 1. Goal

WebSeed is for self-study. A student who is stuck on a task can get help, step by step, up to the whole answer, and can send what the answer says straight into the lab machine to try it. Help is held back: hints come first, and the answer asks once whether the student has tried. A student who wants to practise is never shown the answer by accident.

## 2. Decisions (user, 2026-12-25)

- Hints, then the answer: each task has one or two hints, opened in order; the answer opens only after the last hint, behind a "try it first?" confirmation.
- An answer covers the steps (with their commands and payloads), what the student should see, and short answers to the task's report Questions.
- Rollout: the four pilot labs (secret-key-encryption, buffer-overflow-arm64, arp-cache-poisoning, xss), pushed for the user to check, then the other 26.
- Help files live in the lab, one per task, and reach the page only when asked for (section 4).
- The answers are public, working exploits included: they are in the public repository and on the site, deliberately. The private reference solutions (`solutions/`, a separate repository with tests that run them) stay private; the help files are written for students, from them, not copied.

## 3. Content model

### 3.1 Files

`labs/<id>/help/NN.md`, one per task, `NN` the task's id (`help/03.md` for task 03). A lab has help for every task or for none; the build fails on a help file for a task the lab does not have, and, once a lab has any, on a task without one.

### 3.2 Shape

Exactly these `###` headings, in this order, each with a non-empty body:

```
### Hint 1
### Hint 2        (optional)
### Answer
```

Nothing before the first heading. Inside the answer, `####` and deeper may structure it. The build fails on any other shape.

- **Hint 1:** a nudge. Where to look: the concept, the file, the tool, the right question to ask. No commands to copy.
- **Hint 2:** the approach. The key idea and the steps in words; a command or option may be named in inline code. No command blocks or other code blocks: a hint must not turn into the answer. The build fails on a fenced block in a hint.
- **Answer:** the whole task, in this order:
  1. the steps, each with its commands (command blocks) and payloads;
  2. `**What you should see:**` the outcome, so the student can tell it worked;
  3. `**Questions:**` short answers to the task's report Questions, when it has any.

### 3.3 Markdown

Help files use the lab Markdown of the guided instructions spec 3.3 (command blocks, callouts, term cards, lists as steps; no figures, no `question` blocks, no Check note). Two more forms, in an answer only:

- **A file:** a fenced block whose info string holds `file=<name>` (```` ```c file=task7.c ````), `<name>` matching `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`. It renders as a code block with Copy and **Save to the lab**, which writes it to `~/lab/answers/<name>`, owned by `seed` (section 4.4). Two file blocks in a lab's help may not share a name.
- **A payload for Firefox:** in a web lab, a fenced block whose info string holds the word `firefox` (```` ```html firefox ````). It renders as a code block with Copy and **Copy for Firefox** (section 4.4). The build fails on `firefox` in a lab without a browser.

Every other code block gets Copy, and a command block also gets Paste in terminal, as in the instructions.

## 4. The page

### 4.1 Delivery

The build renders a lab's help files with `labMarkdown` and writes them as one JSON file, `labs/<id>/help-<sha256-12>.json`: `{ "<task id>": { "hints": ["<html>", …], "answer": "<html>" } }`. The page's configuration names it (`help`, absent in a lab without help). The page fetches it the first time a student asks for a hint, and the HTTP cache keeps it (its name changes with its content). Nothing of the help is in the page's HTML, so find-in-page and the page's source show none of it, and the page-code budget (spec section 10) does not grow with it.

### 4.2 Markup

Each task of a lab with help gets, after its text and before its Check box (before the pager when it has no Check):

```
div.help[data-help="NN"] hidden
  button  "Stuck? Show a hint"
  div.help-body   (filled by the page's code)
```

It is `hidden` in the HTML and shown by the page's code, so without JavaScript nothing promises help that cannot come.

### 4.3 Behaviour

- **Show a hint** fetches the help (once per page), then shows hint 1 under the button; the button becomes **Show another hint** while hints remain, then **Show the answer**.
- **Show the answer** first asks in place, not in a dialog: "Tried the hints in the terminal? The answer gives the whole task away." with **Keep trying** (primary, first) and **Show the answer**; Keep trying closes the question. Focus moves to the question, and back to the button on Keep trying.
- Each shown part is a labelled section (`Hint 1`, `Hint 2`, `Answer`); focus moves to the new part's label, which is announced. Parts stay shown; the answer stays at the end.
- What a student has revealed is kept per lab: `localStorage` `webseed:<lab-id>:help`, `{ "<task id>": <level> }`, where level 1 is hint 1, up to the number of hints, and one more is the answer. On the next visit the task's help is folded: a line says what was opened ("You opened hint 1.", "You opened the hints and the answer.") with **Show again**, and the help is fetched only when the student unfolds it (the row's `data-hints` gives the number of hints at build time). Once shown, **Hide** folds the parts again, so a student can try the task fresh. Reset lab clears it with the Check results.
- If the fetch fails, the row says so ("Could not load the hints. Check your connection, then try again.") and the button tries again.
- Revealing is not recorded anywhere else (not in Export, not in the step bar): WebSeed is for practice, not assessment.

### 4.4 Sending an answer to the machine

- **Command blocks:** Copy and Paste in terminal, as in the instructions (site/client/commands.ts gains a way to add blocks after the page has started). Paste puts the commands at the prompt of the terminal last used; nothing runs until the student presses Enter.
- **Save to the lab** (file blocks): once the machine runs, writes the block's text to `~/lab/answers/<name>` as `seed` (`mkdir -p`, then the file, through `vm.exec` with `input`, the name passed as an argument, never through the shell's text). It never writes outside `~/lab/answers/`, so the student's own files are safe; saving again replaces the earlier copy. The button then says "Saved to ~/lab/answers/<name>" for a moment, and the status line says it for screen readers; a failure says why.
- **Copy for Firefox** (web labs): copies the payload, then shows the Browser tab and gives Firefox the keyboard; a note in the row says "Copied. Paste it in Firefox with Ctrl+V (⌘V on a Mac)." wland passes the page's clipboard to Firefox on paste. If the clipboard refuses, the block's text is selected instead, as Copy does.
- Before the machine runs, Paste in terminal and Save to the lab are off, as in the instructions.

### 4.5 Look

- The row sits quietly at the task's end: a secondary button, not the primary colour (the Check button keeps that).
- Hints are panels in the note colour with a small label; the answer is a panel with a 1 px frame and its label, set apart from the task's own text. Command blocks inside look as in the instructions.
- The confirmation is a small inline box: the sentence, then the two buttons.
- Printing shows no help (it is not in the page).

### 4.6 Code and budget

The help code (`site/client/help.ts`) loads with a dynamic import on the first click, as the Browser tab's code does, so it is not part of what every page loads. Export's code moves behind its button the same way, to give the page-code budget room: the XSS page used 153,296 of 155,000 bytes before this work. Lab pages without help load none of it.

## 5. Writing the pilot

- Each pilot task's help is written from the lab's own text and the private reference solution, in WebSeed's voice: plain, short sentences, the commands the lab's environment really has.
- Every answer is run once in the lab machine before it ships; for a task with a Check, the answer's steps must make the Check pass. Where the steps are non-interactive, a VM test runs them and the Check (`test/vm/help-<lab>.test.ts`); interactive steps (two terminals, Firefox) are run by hand in Chrome, and the plan says which.
- Hints say nothing an answer would; a hint never names the final value, payload or key.

## 6. Testing

- Unit: the help file rules (headings, order, empty parts, code in hints, file names, duplicates, `firefox` outside web labs, every task or none); the JSON's shape; rendering of file and Firefox blocks.
- Render: a lab with help has one hidden `div.help` per task, in the right place; a lab without has none, and no `help` in its configuration.
- Content: every pilot lab has help for every task, and each answer has its Steps and What you should see.
- Chrome (fixture lab with help): hints open in order; the answer asks first, Keep trying (primary) closes it; Hide and Show again fold and unfold the parts; after a reload they come back folded, with no fetch until Show again, and go with Reset lab; a failed fetch says so and retries; Paste in terminal from an answer; Save to the lab writes `~/lab/answers/<name>` and nowhere else; Copy for Firefox copies and shows the Browser tab (in the browser fixture lab).
- Budget: the page-code test as today; the help JSON is not page code.

## 7. Main spec and docs

- Main spec 8.2: the "Stuck?" row and a pointer to this spec. Section 10: the help file is fetched on demand and is not page code; Export's code loads on click.
- Guided instructions spec 4.1: the help row's place in a task step.
- `labs/README.md`: the help files, their shape and tone, file and Firefox blocks.
- `PRODUCT.md`: help is part of self-study, not assessment (no change of direction).
