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
//   t=TIME page=home user=NAME match=1|0
//     The page logged in as NAME (empty: it logged nobody in). match: the
//     password hash the page looked up is (1) or is not (0) the stored hash
//     of an employee called NAME; empty when nobody logged in.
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
require_once '/usr/local/lib/seed/webseed-prepend.php';

const WEBSEED_SQLI_LOG = '/var/log/seed-sqli/events.log';
const WEBSEED_SQLI_APP = '/var/www/SQL_Injection/';

function webseed_sqli_db() {
	$db = @new mysqli('10.9.0.6', 'seed', 'dees', 'sqllab_users');
	return $db->connect_errno ? null : $db;
}

/** Every employee: ID => [Name, Salary, Password], or null if the query failed. */
function webseed_sqli_rows($db) {
	$r = $db ? $db->query('SELECT ID, Name, Salary, Password FROM credential') : false;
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

function webseed_sqli_home_done() {
	$id = $GLOBALS['id'] ?? null;
	$name = $GLOBALS['name'] ?? null;
	$hash = $GLOBALS['hashed_pwd'] ?? null;
	// SEED's test for a login: the first row of its query has an id.
	if (!is_scalar($id) || $id == '' || !is_scalar($name)) {
		webseed_sqli_log(['t' => time(), 'page' => 'home', 'user' => '', 'match' => '']);
		return;
	}
	$match = '';
	$db = webseed_sqli_db();
	$stmt = $db ? $db->prepare('SELECT COUNT(*) FROM credential WHERE Name = ? AND Password = ?') : false;
	if ($stmt) {
		$n = (string) $name;
		$h = is_scalar($hash) ? (string) $hash : '';
		$count = 0;
		if ($stmt->bind_param('ss', $n, $h) && $stmt->execute() && $stmt->bind_result($count) && $stmt->fetch()) {
			$match = $count > 0 ? '1' : '0';
		}
		$stmt->close();
	}
	if ($db) $db->close();
	webseed_sqli_log(['t' => time(), 'page' => 'home', 'user' => $name, 'match' => $match]);
}

function webseed_sqli_edit_done($db, $before) {
	$after = webseed_sqli_rows($db);
	if ($db) $db->close();
	$uid = $GLOBALS['id'] ?? null;
	$uid = is_scalar($uid) ? (string) $uid : '';
	$boby = '';
	foreach ($before ?? [] as $id => $row) {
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
}

switch ($_SERVER['SCRIPT_FILENAME'] ?? '') {
	case WEBSEED_SQLI_APP . 'unsafe_home.php':
		ob_start();
		register_shutdown_function('webseed_sqli_home_done');
		break;
	case WEBSEED_SQLI_APP . 'unsafe_edit_backend.php':
		ob_start();
		$webseed_sqli_db = webseed_sqli_db();
		register_shutdown_function('webseed_sqli_edit_done', $webseed_sqli_db, webseed_sqli_rows($webseed_sqli_db));
		unset($webseed_sqli_db);
		break;
}
