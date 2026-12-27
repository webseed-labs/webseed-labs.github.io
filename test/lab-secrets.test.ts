// What a lab's build.sh puts in its bundle must be the same in every build: a student's saved work
// (Level 2's plaintext, the root certificates in client-certs) is checked against it, and a build runs
// again whenever the disk changes or the Actions cache is gone. So the values that were made at random
// once are files in the repository, and build.sh only copies or compiles them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { X509Certificate, createDecipheriv, createHash, createPrivateKey } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { LABS_DIR } from "../src/lab/load.ts";

const read = (path: string) => readFileSync(join(LABS_DIR, path), "utf8");
const cert = (path: string) => new X509Certificate(read(path));

test("no build.sh makes a value at random", () => {
  const random = /\bopenssl (?:rand|req|x509 -req|genrsa|genpkey|ecparam|dhparam)\b|\/dev\/u?random|\$\{?RANDOM\b|\bshuf\b|\bmktemp -u\b|\bdate\b|secret_generator/;
  const found = readdirSync(LABS_DIR)
    .filter((id) => existsSync(join(LABS_DIR, id, "build.sh")))
    .flatMap((id) => read(`${id}/build.sh`).split("\n").filter((l) => !l.startsWith("#") && random.test(l)).map((l) => `${id}: ${l.trim()}`));
  assert.deepEqual(found, []);
});

test("Padding Oracle: Level 2's secret in service/secret.hpp is the one the Check knows", () => {
  const arrays = Object.fromEntries(
    [...read("padding-oracle/service/secret.hpp").matchAll(/> (SECRET_\w+) = \{([^}]*)\}/g)].map((m) => [m[1], Buffer.from(m[2].split(",").filter((b) => b.trim() !== "").map(Number))]),
  );
  const d = createDecipheriv("aes-128-cbc", arrays.SECRET_KEY, arrays.SECRET_IV);
  const secret = Buffer.concat([d.update(arrays.SECRET_CTEXT), d.final()]);
  assert.ok(secret.length >= 32, "at least three blocks to attack");
  assert.equal(createHash("sha256").update(secret).digest("hex"), read("padding-oracle/service/level2.sha256").trim());
});

test("TLS: each stand-in site's certificate has its key, its names and its root", () => {
  const roots = ["one", "two"].map((n) => cert(`tls/service/certs/roots/example-root-${n}.crt`));
  for (const [tld, root] of [["com", roots[0]], ["net", roots[0]], ["org", roots[1]]] as const) {
    const site = cert(`tls/service/certs/sites/${tld}.crt`);
    assert.ok(site.checkPrivateKey(createPrivateKey(read(`tls/service/certs/sites/${tld}.key`))), tld);
    assert.ok(site.checkIssued(root) && site.verify(root.publicKey), tld);
    assert.equal(site.checkHost(`www.example.${tld}`), `www.example.${tld}`);
    assert.ok(site.validToDate.getUTCFullYear() >= 2036, `${tld}: ${site.validTo}`);
  }
});

test("RSA: Task 6's chain leads from www.example.org to the root", () => {
  const [root, inter, server] = ["root", "inter", "server"].map((n) => cert(`rsa/service/${n}.crt`));
  assert.ok(root.ca && root.verify(root.publicKey));
  assert.ok(inter.ca && inter.checkIssued(root) && inter.verify(root.publicKey));
  assert.ok(!server.ca && server.checkIssued(inter) && server.verify(inter.publicKey));
  assert.equal(server.checkHost("www.example.org"), "www.example.org");
  assert.ok(server.checkPrivateKey(createPrivateKey(read("rsa/service/server.key"))));
});

test("the certificate authorities' keys are not in the repository", () => {
  const keys = ["tls/service", "rsa/service"].flatMap((dir) =>
    readdirSync(join(LABS_DIR, dir), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".key")),
  );
  assert.deepEqual(keys.sort(), ["certs/sites/com.key", "certs/sites/net.key", "certs/sites/org.key", "server.key"]);
});
