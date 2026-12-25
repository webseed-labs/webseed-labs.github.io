import { test } from "node:test";
import assert from "node:assert/strict";
import { labMarkdown, sessionCommands, type LabMarkdownContext } from "../site/markdown.ts";

const SVG = `<svg viewBox="0 0 10 10"><rect class="node" x="1" y="1" width="8" height="8"/></svg>`;
const ctx = (guided = true): LabMarkdownContext => ({ labId: "lab", guided, figures: new Map([["figures/box.svg", SVG]]), used: new Set() });
const render = (src: string, o: { minHeading?: number; check?: boolean } = {}, c = ctx()) => labMarkdown(src, c, { file: "lab/x.md", ...o });

test("a question block is a question whose answer opens in place", () => {
  const { html } = render("```question\nWhy *this*?\n---\nBecause `that`.\n\nMore.\n```\n");
  assert.equal(
    html,
    '<details class="selfcheck"><summary><span class="q">Why <em>this</em>?</span> <span class="reveal"><span class="show">Show answer</span><span class="hide">Hide answer</span></span></summary>\n<div class="answer">\n<p>Because <code>that</code>.</p>\n<p>More.</p>\n</div></details>\n',
  );
});

test("a question block needs one --- line, a question and an answer", () => {
  assert.throws(() => render("```question\nWhy?\nBecause.\n```\n"), /^Error: lab\/x\.md: a question block is a question, a line holding only ---, then the answer/);
  assert.throws(() => render("```question\nWhy?\n---\nA\n---\nB\n```\n"), /a question block is a question, a line holding only ---/);
  assert.throws(() => render("```question\n---\nBecause.\n```\n"), /a question block needs both a question and an answer/);
});

test("other code blocks render as code", () => {
  assert.equal(render("```\nkey = 00112233\n```\n").html, "<pre><code>key = 00112233\n</code></pre>\n");
  assert.equal(render("```c\n$ not a prompt in C\n```\n").html, '<pre><code class="language-c">$ not a prompt in C\n</code></pre>\n');
});

test("a block starting with a $ prompt is a command block: the prompt cannot be selected, output is apart", () => {
  assert.equal(
    render("```\n$ ls -l\ntotal 0\n```\n").html,
    '<div class="cmd"><pre><code><span class="c"><span class="p" aria-hidden="true">$ </span>ls -l</span>\n<span class="o">total 0</span></code></pre></div>\n',
  );
});

test("a command's note, two spaces then // or <-, is kept apart from the command", () => {
  const { html } = render("```\n$ sudo rndc flush  // empty the cache\n$ su seed  <- as seed\n$ echo a//b\n```\n");
  assert.match(html, /<span class="c"><span class="p" aria-hidden="true">\$ <\/span>sudo rndc flush<span class="n">  \/\/ empty the cache<\/span><\/span>/);
  assert.match(html, /su seed<span class="n">  &lt;- as seed<\/span>/);
  assert.match(html, /<\/span>echo a\/\/b<\/span>/, "// inside a command is not a note");
});

test("a command ending in a backslash continues on the next line", () => {
  const { html } = render("```\n$ openssl enc -aes-128-cbc \\\n    -in plain.txt\nout\n```\n");
  assert.match(html, /aes-128-cbc \\<\/span>\n<span class="c">    -in plain\.txt<\/span>\n<span class="o">out<\/span>/);
});

test("lines after bash's > prompt continue the command; elsewhere > is output", () => {
  const { html } = render("```\n$ python3 -c '\n> import sys\n> ' x.bin\nok\n> not a continuation\n```\n");
  assert.match(html, /<span class="c"><span class="p" aria-hidden="true">&gt; <\/span>import sys<\/span>\n<span class="c"><span class="p" aria-hidden="true">&gt; <\/span>&#39; x\.bin<\/span>\n<span class="o">ok<\/span>\n<span class="o">&gt; not a continuation<\/span>/);
});

test("a console block also takes root's # prompt; elsewhere # is a comment", () => {
  const { html } = render("```console\n# iptables -L\n$ whoami\nseed\n```\n");
  assert.match(html, /<span class="p" aria-hidden="true"># <\/span>iptables -L/);
  assert.match(html, /<span class="p" aria-hidden="true">\$ <\/span>whoami/);
  assert.equal(render("```\n# a comment\n```\n").html, "<pre><code># a comment\n</code></pre>\n");
});

test("a command block escapes what it shows", () => {
  assert.match(render("```\n$ echo '<script>' > x\n```\n").html, /echo &#39;&lt;script&gt;&#39; &gt; x/);
});

test("a list whose every item defines a **term** becomes term cards", () => {
  assert.equal(
    render("- **IV**: a value that starts the chain.\n- **Padding** (PKCS#7): fills the last block.\n").html,
    '<dl class="terms">\n<div><dt><strong>IV</strong></dt><dd>a value that starts the chain.</dd></div>\n<div><dt><strong>Padding</strong> (PKCS#7)</dt><dd>fills the last block.</dd></div>\n</dl>\n',
  );
});

test("a list with one item, or one item that is not a term, stays a list", () => {
  assert.equal(render("- **IV**: a value.\n").html, "<ul>\n<li><strong>IV</strong>: a value.</li>\n</ul>\n");
  assert.match(render("- **IV**: a value.\n- run it again\n").html, /^<ul>/);
});

test("a step's ### headings get ids in the step, and come back for its outline", () => {
  const r = labMarkdown("### Block ciphers\n\nText.\n\n### Block *ciphers*\n\n### Title\n", ctx(), { file: "lab/x.md", step: "concepts" });
  assert.match(r.html, /^<h3 id="concepts-block-ciphers" tabindex="-1">Block ciphers<\/h3>/);
  assert.deepEqual(
    r.sections.map((x) => x.id),
    ["concepts-block-ciphers", "concepts-block-ciphers-2", "concepts-title-2"],
    "ids are unique, and never the step heading's own -title",
  );
  assert.equal(r.sections[1].html, "Block <em>ciphers</em>");
  assert.deepEqual(render("### Plain\n").sections, [], "without a step, headings are left alone");
  assert.equal(render("### Plain\n").html, "<h3>Plain</h3>\n");
});

test("an ordered list starting past 1 sets the stepper's counter", () => {
  assert.match(render("3. Third\n4. Fourth\n").html, /^<ol start="3" style="counter-reset: step 2">/);
  assert.match(render("1. First\n").html, /^<ol>/);
});

test("Questions and Note callouts are labelled panels; other blockquotes stay blockquotes", () => {
  assert.equal(
    render("> **Questions:** Answer these.\n>\n> 1. Why?\n").html,
    '<div class="callout questions"><p class="callout-label">Questions</p>\n<p>Answer these.</p>\n<ol>\n<li>Why?</li>\n</ol>\n</div>\n',
  );
  assert.equal(render("> **Note:** Keep a copy.\n").html, '<div class="callout note"><p class="callout-label">Note</p>\n<p>Keep a copy.</p>\n</div>\n');
  assert.equal(render("> **Tip:** not a label.\n").html, "<blockquote>\n<p><strong>Tip:</strong> not a label.</p>\n</blockquote>\n");
});

test("Differs from SEED is folded in a guided lab and open in others", () => {
  assert.equal(render("> **Differs from SEED:** No containers.\n").html, '<details class="differs"><summary>Differs from SEED</summary>\n<p>No containers.</p>\n</details>\n');
  assert.equal(
    render("> **Differs from SEED:** No containers.\n", {}, ctx(false)).html,
    '<div class="callout differs"><p class="callout-label">Differs from SEED</p>\n<p>No containers.</p>\n</div>\n',
  );
});

test("a Check note is taken out of a checked task's text, once", () => {
  const r = render("Do it.\n\n> **Check:** Looks for the file.\n", { check: true });
  assert.equal(r.html, "<p>Do it.</p>\n");
  assert.equal(r.checkNote, "<p>Looks for the file.</p>\n");
  assert.equal(render("Do it.\n", { check: true }).checkNote, null);
  assert.throws(() => render("> **Check:** Looks.\n"), /^Error: lab\/x\.md: a Check note belongs in the text of a task with a Check/);
  assert.throws(() => render("> **Check:** A.\n\n> **Check:** B.\n", { check: true }), /a task has at most one Check note/);
});

test("a figure is inlined from the lab's figures, with its caption, and noted as used", () => {
  const c = ctx();
  const { html } = render('Before.\n\n![A box](figures/box.svg "The box")\n', {}, c);
  assert.equal(
    html,
    '<p>Before.</p>\n<figure class="fig"><svg role="img" aria-label="A box" viewBox="0 0 10 10"><rect class="node" x="1" y="1" width="8" height="8"/></svg><figcaption>The box</figcaption></figure>\n',
  );
  assert.deepEqual([...c.used], ["figures/box.svg"]);
  assert.doesNotMatch(render("![A box](figures/box.svg)\n").html, /figcaption/);
});

test("a figure's ids are prefixed with <lab>_<name>_, so two figures cannot collide", () => {
  // Hyphens join words in lab ids and figure names, but neither holds "_": with "-" as the separator,
  // figure a's id b-c and figure a-b's id c would both become lab-a-b-c.
  const figures = new Map([
    ["figures/a.svg", '<svg viewBox="0 0 1 1"><marker id="b-c"/><path d="M0 0" marker-end="url(#b-c)"/></svg>'],
    ["figures/a-b.svg", '<svg viewBox="0 0 1 1"><marker id="c"/><path d="M0 0" marker-end="url(#c)"/></svg>'],
  ]);
  const { html } = render("![A](figures/a.svg)\n\n![A-B](figures/a-b.svg)\n", {}, { ...ctx(), figures });
  assert.deepEqual([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]), ["lab_a_b-c", "lab_a-b_c"]);
  assert.deepEqual([...html.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]), ["lab_a_b-c", "lab_a-b_c"]);
});

test("a figure is shown once in its lab", () => {
  assert.throws(() => render("![A box](figures/box.svg)\n\n![A box](figures/box.svg)\n"), /^Error: lab\/x\.md: figures\/box\.svg: a figure is shown once/);
  // The context is the lab's: a second file showing the figure again fails too.
  const c = ctx();
  render("![A box](figures/box.svg)\n", {}, c);
  assert.throws(() => render("![A box](figures/box.svg)\n", {}, c), /figures\/box\.svg: a figure is shown once/);
});

test("an image under figures/ must name a figure, figures/<name>.svg", () => {
  for (const src of ["![x](figures/Bad.svg)\n", "![x](figures/a_b.svg)\n", "![x](figures/sub/a.svg)\n", "![x](figures/a.png)\n", "See ![x](figures/Bad.svg) here.\n"]) {
    assert.throws(() => render(src), /^Error: lab\/x\.md: figures\/[^:]+: a figure is figures\/<name>\.svg, <name> in lowercase letters, digits and hyphens/, src);
  }
});

test("a figure must exist, have alt text, be safe and stand alone", () => {
  assert.throws(() => render("![A box](figures/none.svg)\n"), /^Error: lab\/x\.md: no figures\/none\.svg in the lab/);
  assert.throws(() => render("![](figures/box.svg)\n"), /figures\/box\.svg needs alt text/);
  assert.throws(() => render("See ![A box](figures/box.svg) here.\n"), /a figure \(figures\/box\.svg\) must be a paragraph of its own/);
  const bad: LabMarkdownContext = { ...ctx(), figures: new Map([["figures/box.svg", '<svg viewBox="0 0 1 1" onload="x()"></svg>']]) };
  assert.throws(() => render("![A box](figures/box.svg)\n", {}, bad), /lab\/x\.md: figures\/box\.svg: the onload attribute is not allowed/);
});

test("headings start at minHeading", () => {
  assert.throws(() => render("## Big\n", { minHeading: 3 }), /^Error: lab\/x\.md: headings here start at ###: the step's own heading comes first/);
  assert.match(render("### Fine\n", { minHeading: 3 }).html, /<h3>Fine<\/h3>/);
  assert.match(render("## Fine without a minimum\n").html, /<h2>/);
});

test("raw HTML is text, and links and images keep the site's rules", () => {
  assert.match(render("Hi <b>x</b>\n").html, /&lt;b&gt;/);
  assert.throws(() => render("![x](https://example.org/a.png)\n"), /^Error: lab\/x\.md: Markdown images must come from this site/);
  assert.throws(() => render("[x](javascript:alert(1))\n"), /may not use javascript:/);
});

test("a callout body starts with a capital, unless it starts with code", () => {
  assert.equal(render("> **Note:** keep a copy.\n").html, '<div class="callout note"><p class="callout-label">Note</p>\n<p>Keep a copy.</p>\n</div>\n');
  assert.equal(render("> **Note:** `ls` lists files.\n").html, '<div class="callout note"><p class="callout-label">Note</p>\n<p><code>ls</code> lists files.</p>\n</div>\n');
  assert.equal(
    render("> **Differs from SEED:** no containers.\n").html,
    '<details class="differs"><summary>Differs from SEED</summary>\n<p>No containers.</p>\n</details>\n',
  );
});

test("a table sits in a box that scrolls on its own, so a wide one never widens the page", () => {
  const { html } = render("| a | b |\n|---|---|\n| 1 | 2 |\n");
  assert.match(html, /^<div class="table"><table>\n<thead>[\s\S]*<\/table>\n<\/div>\n$/);
  assert.equal(html.match(/<table>/g)?.length, 1);
});

test("file= and firefox belong on code blocks in an answer only", () => {
  assert.throws(() => render("```c file=a.c\nx\n```\n"), /^Error: lab\/x\.md: file= belongs on a code block in an answer/);
  assert.throws(() => render("```html firefox\nx\n```\n"), /firefox belongs on a code block in an answer/);
  const hint = (src: string) => labMarkdown(src, ctx(), { file: "lab/help/01.md", minHeading: 4, help: { part: "hint", browser: true } });
  assert.throws(() => hint("```c file=a.c\nx\n```\n"), /file= belongs on a code block in an answer/);
  assert.equal(hint("Plain `ls`.\n").html, "<p>Plain <code>ls</code>.</p>\n");
});

test("in an answer every code block is wrapped for its buttons", () => {
  const answer = (src: string, browser = false) => labMarkdown(src, ctx(), { file: "lab/help/01.md", minHeading: 4, help: { part: "answer", browser } });
  assert.equal(answer("```c file=task7.c\nint x;\n```\n").html, '<div class="code file" data-file="task7.c"><pre><code class="language-c">int x;\n</code></pre></div>\n');
  assert.deepEqual(answer("```c file=task7.c\nint x;\n```\n\n```file=b.txt\nb\n```\n").files, ["task7.c", "b.txt"]);
  assert.equal(answer("```file=b.txt\n<b>\n```\n").html, '<div class="code file" data-file="b.txt"><pre><code>&lt;b&gt;\n</code></pre></div>\n');
  assert.equal(answer("```html firefox\n<script>alert('x')</script>\n```\n", true).html, '<div class="code firefox"><pre><code class="language-html">&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;\n</code></pre></div>\n');
  assert.equal(answer("```\nplain\n```\n").html, '<div class="code"><pre><code>plain\n</code></pre></div>\n');
  assert.match(answer("```\n$ ls\n```\n").html, /^<div class="cmd">/);
  assert.deepEqual(answer("```\n$ ls\n```\n").files, []);
  assert.throws(() => answer("```console file=a.sh\n$ ls\n```\n"), /a command block is not a file or a payload/);
  assert.throws(() => answer("```html firefox\nx\n```\n"), /firefox blocks are for web labs: this lab has no browser/);
  assert.throws(() => answer("```question\nQ\n---\nA\n```\n"), /a help file has no question blocks/);
});

test("sessionCommands gives a command block's commands, continuations joined, as Copy does", () => {
  assert.deepEqual(sessionCommands("$ cd ~/lab  // go\n$ ls \\\n  -l\nout\n", ""), ["cd ~/lab", "ls \\\n  -l"]);
  assert.deepEqual(sessionCommands("$ python3 -c '\n> print(1)\n> '\n", ""), ["python3 -c '\nprint(1)\n'"]);
  assert.deepEqual(sessionCommands("# whoami\nroot\n", "console"), ["whoami"]);
  assert.equal(sessionCommands("int x;\n", "c"), null);
  assert.equal(sessionCommands("# a comment\n", ""), null);
});
