# WebSeed: guided lab instructions

Status: approved design, 2026-12-23. Extends the main spec (`2026-12-17-webseed-design.md`, section 8.2) and `PRODUCT.md`.

## 1. Goal

A lab page should teach the ideas first, then walk the student through the lab one step at a time. Today the instructions pane is one long column: SEED's overview, the environment reference, every task and every "Differs from SEED" note, about 17,000 px of plain text for the XSS lab, with nothing that teaches the ideas before Task 1.

This change:

- adds a **Concepts** step to each lab: the ideas the lab relies on, one diagram, key terms and a few self-check questions;
- shows the instructions **one step at a time** (Concepts, Lab environment, Task 0 … Task N), with a step bar and Back/Next;
- gives each task a **goal** line, and sets questions, Check notes and "Differs from SEED" notes apart from the running text;
- improves the pane's reading typography.

WebSeed is for teaching and practice (PRODUCT.md). The concepts and self-checks teach; they never give away a lab's answers.

Out of scope: the workspace (terminals, Browser tab), the top bar, the home page, and a resizable split.

## 2. Decisions (user, 2026-12-23)

| Question | Choice |
|---|---|
| Teaching | A Concepts step per lab with a self-check, plus a one-line goal per task |
| Structure | One step at a time, with a step bar and Back/Next; all steps in order without JavaScript |
| Rollout | Pilot four labs (Secret-Key Encryption, Buffer Overflow, ARP Cache Poisoning, XSS), the user reviews them, then the other 26 |

Visual world: WebSeed's own (system fonts, the stylesheet's colours, light and dark, the mark). This extends the lab page; it adds no new identity.

## 3. Content model

A lab with `learn.md` is a **guided** lab. The pilot makes four labs guided; the rollout makes all 30 guided, and then `learn.md` becomes required.

### 3.1 `learn.md` (new, the Concepts step)

- Opens with the lab's overview: what the student does in this lab, moved from the first paragraph(s) of `intro.md`.
- Then three to five short sections (`###` headings, about 150 words each at most) on the ideas the lab relies on, from first principles, for a student new to the topic.
- One figure: `![Alt text](figures/<name>.svg)` (section 3.4).
- `### Key terms`: four to eight terms, as a list of `**Term**: definition`.
- `### Check yourself`: three to five self-check questions (section 3.3).
- Optionally, a last line pointing to further reading (the SEED book's chapter, already cited in some intros).
- 600 to 1000 words in all, counting every word in the file (questions, answers and key terms too). Headings are `###` or deeper: the step's own heading is the `h2`.
- Voice: plain Australian English, "you", short sentences, no inflated claims (PRODUCT.md).
- **No answers.** It explains mechanisms at textbook level. It never gives a lab's payloads, addresses, offsets, keys, the steps of an attack in this lab, or answers to its report questions or Checks.

### 3.2 `intro.md` (the Lab environment step)

In a guided lab, `intro.md` holds the environment only: files, hosts and addresses, accounts, services, how the Checks behave, and its "Differs from SEED" note. Its headings are `###` or deeper. In other labs it is unchanged and its step is called "Introduction".

In a guided lab the task files' headings (SEED's subtasks, such as "Task 2.A") are also `###` or deeper, since each step's own heading is the `h2`; the build fails on a `#` or `##`. In other labs a task file may still use `##`.

### 3.3 Markdown conventions

Lab Markdown still has no raw HTML. The renderer gives meaning to these forms:

- **Self-check question:** a fenced block with the info string `question`. The question comes first, then a line holding only `---`, then the answer. Both parts are Markdown. It renders as a `<details>` whose summary is the question and whose body is the answer, revealed by "Show answer". Exactly one `---` line, both parts non-empty, or the build fails.

  ````
  ```question
  Why can a script stored in Samy's profile read Alice's cookies for the site?
  ---
  Alice's browser receives the script as part of a page from `www.seed-server.com`, so it runs with that site's origin...
  ```
  ````

- **Callouts:** a blockquote whose first paragraph starts with one of these bold labels.
  - `> **Questions:** …`: the task's questions for the student's report, rendered as a labelled panel.
  - `> **Check:** …`: what the task's Check does and needs, rendered inside the Check box above its button. Allowed only in a task with `check: true`, at most once per task.
  - `> **Note:** …`: a practical note, rendered as a labelled panel.
  - `> **Differs from SEED:** …`: in a guided lab, folded (`<details>`, summary "Differs from SEED"). In other labs it stays open, as a labelled panel, since its notes may still hold practical instructions.
  - Any other blockquote renders as a plain blockquote.
- **Command block:** a fenced block with no info string whose first line starts with `$ `, or one with the info string `console`, where root's `# ` is a prompt too (elsewhere `# ` is too often a comment). Lines after a prompt are commands; a command ending in `\` continues on the next line, and so do the lines after it that start with bash's `> ` prompt (a quoted script spread over lines). A note after a command, two spaces or more then `//` or `<-` (`$ cd  <- as seed`), is the author's. Every other line is the command's output. It renders in the terminal's colours as `div.cmd`: prompts and notes cannot be selected, output is dimmed, and the page adds Copy and Paste in terminal, which take the commands alone (section 4.4).
- **Term cards:** a bulleted list of two items or more, each `**term**: meaning` (a few words may follow the bold term, such as `**Padding** (PKCS#7): …`), renders as a `dl.terms` of cards. A list with any other item stays a list.
- **Steps:** an ordered list renders as a stepper, numbered badges joined by a rail; a list that starts past 1 keeps its numbers.
- In a guided lab, practical instructions live in the running text or a Note, and Check behaviour in a Check note, so folding "Differs from SEED" hides nothing a student needs. "Differs from SEED" keeps only what differs from SEED's handout.

### 3.4 Figures

- Files `labs/<id>/figures/<name>.svg` (`<name>` matches `^[a-z0-9-]+$`), referenced only from the lab's Markdown as `figures/<name>.svg`. The loader accepts `figures/`; the build fails on a figure that is missing, unused or shown twice, and on any other image under `figures/`.
- The build inlines each figure into the page as `<figure class="fig">` holding the SVG with `role="img"` and an `aria-label` from the Markdown alt text, followed by a `<figcaption>` when the image has a title (`![alt](figures/x.svg "Caption")` puts "Caption" there).
- Inline, the figure takes the page's colours from classes the stylesheet defines, so it follows light and dark. The figure vocabulary (section 4.6) is the only styling a figure uses: no `style` attributes, no `<style>` element, and `fill` or `stroke` attributes only as `none`.
- Safety: the build accepts only these elements: `svg g path rect circle ellipse line polyline polygon text tspan title desc defs marker use`; no attribute starting with `on`; `href` only as `#id`; `url(...)` only as `url(#id)`, and only in `marker-start` and `marker-end` (which are `none` or `url(#id)`); attribute values are plain text, without `&` or `\`. Each figure's `id`s, and their references, are prefixed with `<lab-id>_<name>_`; neither a lab id nor a figure name holds `_`, so two figures on one page cannot collide. A figure is shown once in its lab, so its ids are not repeated.
- Size: the viewBox is about 480 units wide and text is 14 units, so text reads at 12 to 14 px in the desktop pane. The figure scales down with the pane to 24 rem wide, and below that scrolls sideways inside its frame.

### 3.5 `lab.json`

Each task may have `goal`: one sentence of plain text, 1 to 160 characters, no Markdown, saying what the student achieves in the task ("Encrypt a picture with ECB and CBC, and see what each mode leaves visible."). A guided lab has a goal for every task. It renders under the task's heading.

## 4. The instructions pane

### 4.1 Structure (static HTML, built at build time)

```
article.instructions
  nav.steps            step bar (sticky)
  section.step#concepts          Concepts (guided labs)
  section.step#environment       Lab environment (guided labs; #introduction, "Introduction", in others)
  section.step.task#task-NN      one per task
  footer.credit        SEED credit, and the "adapted" note
```

- Each step section has an `h2` (Concepts; Lab environment or Introduction; "Task N: Title"), focusable with `tabindex="-1"`. A task's `h2` keeps its id `task-NN-title`.
- Each `###` heading has an id in its step (`concepts-block-ciphers`; a repeated heading gets `-2`) and `tabindex="-1"`. A step with three `###` sections or more opens with an outline of them (`nav.outline`, "In this step"), whose links show the section and move focus to its heading.
- The first step (Concepts; Introduction in an unguided lab) opens, under its `h2` and before the outline, with the lab's film when it has one (added 2026-12-25): `figure.fig.film`, a `<video controls preload="none" playsinline>` 1280×720 with its poster, and a `figcaption` giving its length ("A 1 min 34 s film of this lab's ideas, with sound and captions. Watch it first, then read on."). Nothing of the film downloads until the student plays it, except the poster (about 30 KB). The films are `videos/<id>.mp4` and `videos/<id>.webp`, copied by the build under hashed names beside the lab's bundle; `videos/README.md` says how they are made. Their captions are in the picture, and the step's text covers the same ideas at more length.
- A task step: `h2`, the goal (`div.goal`: a small "Goal" label over the sentence), the task's Markdown, then, in a lab with hints and answers, a `div.help[data-help="NN"]` (hidden until the page's code shows it), the Check box when the task has a Check (its Check note, then the button and result), then the pager. The help row holds the "Stuck?" button and the body the page fills; it comes after the task's text and before the Check box (`2026-12-25-webseed-hints-and-answers-design.md`). The last step also ends with `div.finish`: what Export keeps, and an Export button the page's code shows, which works as the top bar's.
- The Lab environment step of a guided lab is cards: each `###` section of `intro.md` is a `section.fact`, in a grid (`div.facts`), then the tasks (`div.tasklist`, "The tasks": each task's number, title and whether it has a Check, linked to its step), then the folded "Differs from SEED".
- Every step ends with a pager: a link back to the previous step and on to the next, each naming the step ("Back: Lab environment", "Next: Task 2: Posting a malicious message…"). The first step has no back link; the last has no next link.
- The credit is outside the steps, so every step shows it.

### 4.2 Step bar

- `nav.steps` with `aria-label="Lab steps"`, an ordered list of links to `#concepts`, `#environment` and each `#task-NN`.
- Labels: "Concepts", "Environment" (its heading says "Lab environment"; in an unguided lab, "Introduction"), then each task's number alone (`1`, `2`, …), except a task 0, which prepares for the others (SEED numbers it so) and says "Prep". A task link's accessible name is "Task N: Title", plus its Check state once known ("passed", "not passed yet").
- Each task link shows its last Check result as a small drawn mark (inline SVG, not a character): a tick for passed, a dot for not yet. The current step is marked with `aria-current="step"` and the accent colour.
- It stays at the top of the pane while the step scrolls (`position: sticky`), and wraps onto a second line when a lab has many tasks.

### 4.3 Behaviour (client, progressive)

Without JavaScript, every step shows in order, and the step bar and pagers are in-page links: today's page, structured.

With JavaScript (a small module, `site/client/steps.ts`):

- Only the current step shows. The others get `hidden="until-found"`, so the browser's find-in-page still searches them; on `beforematch`, the step holding the match becomes current. Browsers without `until-found` treat it as `hidden`.
- The URL hash names the step. A link in the step bar or a pager changes the hash; `hashchange` shows that step, scrolls the pane to its top, and moves focus to the step's `h2` (without scrolling the page). The browser's Back button goes back a step.
- A hash naming an element inside a step (a heading anchor, `#task-03-title`) shows that step and scrolls to the element.
- On load without a hash, the page opens the step last shown for this lab (`localStorage` `webseed:<lab-id>:step`), else the first step. On load the page does not move focus.
- When the hash on load names no step, and when find-in-page opens a step, the page writes that step into the hash with `history.replaceState` (no new history entry), so every entry names its step and Back always returns to the step shown there.
- Check results update the step bar: the Checks module reports each shown result (stored on load, and each new run) to the step bar. A Check that did not finish changes nothing. Reset lab clears the marks with the stored results.

### 4.4 Inside a step

- Reading column: body 1 rem, line height 1.6, measure at most 62 ch (the pane is beside a terminal), more space above a heading than below it.
- `h2` for the step, `h3` for its sections, a clear size and weight step between them.
- The goal: a tinted card under the `h2`, its "Goal" label small, the sentence slightly larger than body text.
- Code blocks: the panel colour, a 1 px line, comfortable padding, horizontal scroll; inline code tinted.
- Command blocks: the terminal's own colours and font, the prompt in its green, output dimmed. A bar above the commands holds Copy (at once; if the clipboard refuses, the commands are selected instead, and a status line says to copy them) and Paste in terminal (once the machine runs: it puts the commands at the prompt of the terminal last used, as a bracketed paste, and moves focus there; nothing runs until the student presses Enter). A status line says what each did, for screen readers.
- Term cards: two columns of small bordered cards (one in a narrow pane), the term above its meaning.
- Ordered lists: a stepper, each step's number in a badge on a thin rail.
- Tables: full width of the column, 1 px rules, header row set apart.
- Callouts (Questions, Note, open Differs): a tinted panel with a 1 px border and a small bold label on its own line. No thick coloured side bar.
- Folded Differs from SEED: a quiet `<details>` row, muted text, opens in place.
- Self-check questions: a list of `<details>` rows, each a question in bold with "Show answer" as the toggle's text; the answer opens below it.
- Check box: a bordered panel at the end of the task holding the Check note (muted, small), the button, and the result.

### 4.5 States

- Check states as today (running, passed, not yet, did not finish), plus the step-bar mark. After 3 s, "Checking…" adds that a Check can take up to 45 seconds. A Check that could not check just now (a victim Check while Firefox starts, or while another Check uses it: `src/lab/check.ts` `NOT_READY`, victim.py's own words) says "Not checked", neutrally, with its hint, and changes no stored result or mark. A stored result keeps its hint, so it shows again on the next visit.
- No-JS and unsupported browsers: all steps show (section 4.3).
- Narrow screens (below 60 rem, one column): the step bar sticks to the top of the viewport while the instructions scroll and leaves with them; a step change scrolls the instructions' top into view.
- Print: all steps show.

### 4.6 Figure vocabulary (style.css)

Classes a figure may use, each mapped to the page's colours:

- `.node` (a box or shape: panel fill, line stroke), `.node.attacker`, `.node.victim`, `.node.server` (stroke in the bad, accent and muted colours).
- `.flow` (an arrow's line: foreground stroke), `.flow.attack` (bad colour), `.flow.dashed`.
- `.head` (an arrowhead marker's fill, foreground), `.head.attack`.
- `text` defaults to the foreground at 14 units; `.label-muted` muted; `.label-strong` semi-bold; `.mono` monospace (for addresses and code only).
- `.region`, `.region.highlight` (memory or data regions: panel fill; highlight in a tint of the accent).

## 5. Pilot content

For Secret-Key Encryption, Buffer Overflow (arm64), ARP Cache Poisoning and XSS:

- `learn.md` with one figure each: CBC's chaining against ECB; an arm64 stack frame and where an overflowing buffer reaches; a forged ARP reply rewriting a cache to put the attacker in the middle; stored XSS from Samy's profile to Alice's browser and back to the site.
- `goal` for every task.
- `intro.md` reduced to the environment, with `###` headings.
- Questions callouts where a task lists questions for the report; Check notes for every Check; practical instructions moved out of the "Differs from SEED" notes.
- Task text otherwise unchanged: SEED's steps, commands and numbering stay.

The user reviews the pilot's accuracy and format on the local server before the rollout.

## 6. Rollout

After the pilot is approved: the same content for the other 26 labs (one plan, a batch of labs per task), then `learn.md`, a figure and task goals become required, and the open "Differs from SEED" style for unguided labs goes.

Done: every lab is guided (rollout plan `2026-12-23-guided-rollout.md`). The renderer keeps the unguided form for the test fixtures.

## 7. Testing

- Fixture: a guided test lab, `test/fixtures/labs/guided`, with every convention, for the host and Chrome tests; `hello` stays unguided.
- Host: the `goal` field (valid, too long, Markdown-free); the loader accepts `learn.md` and `figures/*.svg`; the build fails on a bad question block, a misplaced Check note, a missing, unused or unsafe figure, and `#`/`##` headings in a guided lab's `learn.md`, `intro.md` or task files; the rendered page has the step bar, sections, goals, pagers, callouts, question `<details>`, the inlined figure with prefixed ids, and the credit outside the steps; a guided lab folds Differs, an unguided lab does not.
- Content: each pilot lab has `learn.md` with one figure, three to five questions and four to eight key terms, and a goal for every task.
- Chrome: without JavaScript every step shows; with it, one step shows, Next and Back work, a hash opens its step, browser Back returns a step, the step is restored after a reload, focus moves to the step heading, a Check result marks the step bar, `beforematch` switches step; the budgets still pass.
- Visual check: the four pilot labs at 1440 × 900 and 390 × 844, light and dark.

## 8. Main spec changes

Section 8.2 gains the steps, the Concepts step and the conventions in brief, pointing here. `labs/README.md` documents `learn.md`, `figures/`, `goal` and the Markdown conventions.
