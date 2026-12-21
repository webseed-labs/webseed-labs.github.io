<?php
// WebSeed: the SQL Injection lab's evidence, for Checks 02 and 03. Apache
// prepends this file to every page in /var/www/SQL_Injection
// (webseed-sqli.conf), in place of WebSeed's shared prepend, which it
// includes first. SEED's files are unchanged.
//
// For SEED's login page (unsafe_home.php) and edit backend
// (unsafe_edit_backend.php), it adds one line per request to
// /var/log/seed-sqli/events.log, which only www-data (Apache) and root can
// read or write. A line is tab-separated key=value fields. Every value is
// URL-encoded, so no value can add a field or a line.
//
//   t=TIME page=home user=NAME match=1|0 hash=HASH
//     The page logged in as NAME (empty: it logged nobody in), with the
//     password hash HASH. match: HASH is (1) or is not (0) the stored hash
//     of an employee called NAME. match and hash are empty when nobody
//     logged in.
//   t=TIME page=edit uid=ID user=NAME salary=BEFORE,AFTER hash=BEFORE,AFTER
//          boby=ID boby_salary=BEFORE,AFTER boby_hash=BEFORE,AFTER
//     The logged-in employee (the session's; empty: none), and that
//     employee's and Boby's salary and password hash before the page ran
//     and after it.
//
// The facts come from the page's own variables, read once it has finished
// (in a shutdown function, which also runs after die() and exit), and from
// the database. Output buffering holds the page back until the line is
// written, so a client that has the page finds its line in the log.
//
// What changed between a request's two looks at the database is its own
// doing only if no other request ran in between: an edit landing inside
// another request's window would count as that request's. So each request
// to these two pages first takes a MariaDB advisory lock on the prepend's
// own connection, and holds it until its line is written: these requests
// run one at a time. MariaDB releases the lock when that connection ends,
// also when PHP or Apache's worker dies. A request that cannot get the lock
// within WEBSEED_SQLI_WAIT seconds (another one is stuck, for example in a
// slow query, or the database is not answering) does not run SEED's page: it
// answers 503, changes nothing and writes no line. Run without the lock, its
// change could land in the stuck request's window.
require_once '/usr/local/lib/seed/webseed-prepend.php';

const WEBSEED_SQLI_LOG = '/var/log/seed-sqli/events.log';
const WEBSEED_SQLI_APP = '/var/www/SQL_Injection/';
const WEBSEED_SQLI_LOCK = 'webseed_sqli';
const WEBSEED_SQLI_WAIT = 3;

function webseed_sqli_db() {
	$db = @new mysqli('10.9.0.6', 'seed', 'dees', 'sqllab_users');
	return $db->connect_errno ? null : $db;
}

/** A connection that holds the evidence lock, or null. */
function webseed_sqli_lock() {
	$db = webseed_sqli_db();
	if (!$db) return null;
	$r = $db->query("SELECT GET_LOCK('" . WEBSEED_SQLI_LOCK . "', " . WEBSEED_SQLI_WAIT . ")");
	$row = $r ? $r->fetch_row() : null;
	if ($row && $row[0] == 1) return $db;
	$db->close();
	return null;
}

function webseed_sqli_unlock($db) {
	$db->query("DO RELEASE_LOCK('" . WEBSEED_SQLI_LOCK . "')");
	$db->close();
}

/** Every employee: ID => [Name, Salary, Password], or null if the query failed. */
function webseed_sqli_rows($db) {
	$r = $db->query('SELECT ID, Name, Salary, Password FROM credential');
	if (!$r) return null;
	$rows = [];
	while ($row = $r->fetch_row()) $rows[$row[0]] = [$row[1], $row[2], $row[3]];
	return $rows;
}

function webseed_sqli_log(array $fields) {
	$line = [];
	foreach ($fields as $k => $v) {
		$line[] = $k . '=' . (is_array($v) ? implode(',', array_map('webseed_sqli_enc', $v)) : webseed_sqli_enc($v));
	}
	@file_put_contents(WEBSEED_SQLI_LOG, implode("\t", $line) . "\n", FILE_APPEND | LOCK_EX);
}

function webseed_sqli_enc($v) {
	return is_scalar($v) ? rawurlencode((string) $v) : '';
}

function webseed_sqli_home_done($db) {
	try {
		$id = $GLOBALS['id'] ?? null;
		$name = $GLOBALS['name'] ?? null;
		$hash = $GLOBALS['hashed_pwd'] ?? null;
		// SEED's test for a login: the first row of its query has an id.
		if (!is_scalar($id) || $id == '' || !is_scalar($name)) {
			webseed_sqli_log(['t' => time(), 'page' => 'home', 'user' => '', 'match' => '', 'hash' => '']);
			return;
		}
		$n = (string) $name;
		$h = is_scalar($hash) ? (string) $hash : '';
		$match = '';
		$stmt = $db->prepare('SELECT COUNT(*) FROM credential WHERE Name = ? AND Password = ?');
		if ($stmt) {
			$count = 0;
			if ($stmt->bind_param('ss', $n, $h) && $stmt->execute() && $stmt->bind_result($count) && $stmt->fetch()) {
				$match = $count > 0 ? '1' : '0';
			}
			$stmt->close();
		}
		webseed_sqli_log(['t' => time(), 'page' => 'home', 'user' => $n, 'match' => $match, 'hash' => $h]);
	} finally {
		webseed_sqli_unlock($db);
	}
}

function webseed_sqli_edit_done($db, $before) {
	try {
		$after = webseed_sqli_rows($db);
		if ($before === null || $after === null) return;
		$uid = $GLOBALS['id'] ?? null;
		$uid = is_scalar($uid) ? (string) $uid : '';
		$boby = '';
		foreach ($before as $id => $row) {
			if ($row[0] === 'Boby') {
				$boby = (string) $id;
				break;
			}
		}
		$col = function ($id, $i) use ($before, $after) {
			return [$before[$id][$i] ?? '', $after[$id][$i] ?? ''];
		};
		webseed_sqli_log([
			't' => time(),
			'page' => 'edit',
			'uid' => $uid,
			'user' => $before[$uid][0] ?? '',
			'salary' => $col($uid, 1),
			'hash' => $col($uid, 2),
			'boby' => $boby,
			'boby_salary' => $col($boby, 1),
			'boby_hash' => $col($boby, 2),
		]);
	} finally {
		webseed_sqli_unlock($db);
	}
}

function webseed_sqli_start() {
	ob_start();
	$db = webseed_sqli_lock();
	if ($db) return $db;
	http_response_code(503);
	header('Content-Type: text/plain; charset=utf-8');
	echo "WebSeed: this page did not run, because another request to the login or Edit Profile page is still running.\n";
	echo "Try again when that request has finished.\n";
	exit;
}

switch ($_SERVER['SCRIPT_FILENAME'] ?? '') {
	case WEBSEED_SQLI_APP . 'unsafe_home.php':
		register_shutdown_function('webseed_sqli_home_done', webseed_sqli_start());
		break;
	case WEBSEED_SQLI_APP . 'unsafe_edit_backend.php':
		$webseed_sqli_db = webseed_sqli_start();
		register_shutdown_function('webseed_sqli_edit_done', $webseed_sqli_db, webseed_sqli_rows($webseed_sqli_db));
		unset($webseed_sqli_db);
		break;
}
