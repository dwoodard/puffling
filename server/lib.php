<?php
// Shared by claim.php and family.php. PHP 8 + OpenSSL + SQLite (standard on Laravel Forge).
const PUBLIC_JWK = ['x' => 'JuKAlV95Di2xHlUc-QRaXMQ8QBO9vQd-5TzNbA3JUXg', 'y' => '8TSk65sdE_B3ysycgFKU18CdxPRoL5fwJAfzAF8Yw44'];
const REVOKED_URL = 'https://pufflings.on-forge.com/play/revoked.json';
const FAMILY_SEATS = 6;

// The site folder. With Forge zero-downtime deployments this file is in <site>/releases/<id>/public,
// and anything kept between deploys (the database) belongs in <site>, not in a release.
function site_root() {
  $r = dirname(__DIR__);
  return basename(dirname($r)) === 'releases' ? dirname($r, 2) : $r;
}

// Forge's Environment tab writes a .env file; PHP doesn't read it on its own.
(function () {
  $f = is_readable(dirname(__DIR__) . '/.env') ? dirname(__DIR__) . '/.env' : site_root() . '/.env';
  if (!is_readable($f)) return;
  foreach (file($f, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
    if (!preg_match('/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/', $line, $m) || getenv($m[1]) !== false) continue;
    putenv($m[1] . '=' . trim($m[2], " \t\"'"));
  }
})();

function cors_json() {
  header('Content-Type: application/json');
  header('Access-Control-Allow-Origin: *');
  header('Access-Control-Allow-Methods: POST, OPTIONS');
  header('Access-Control-Allow-Headers: Content-Type');
  if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['ok' => false, 'error' => 'post'], 405);
}
function out($a, $status = 200) { http_response_code($status); echo json_encode($a); exit; }
function input() { return json_decode(file_get_contents('php://input'), true) ?: []; }
function b64u($s) { return base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4)); }
function to_b64u($b) { return rtrim(strtr(base64_encode($b), '+/', '-_'), '='); }

function db() {
  static $db = null;
  if ($db) return $db;
  $db = new PDO('sqlite:' . (getenv('PUFFLING_CLAIM_DB') ?: site_root() . '/puffling-claims.sqlite'));
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $db->exec('PRAGMA journal_mode = WAL'); $db->exec('PRAGMA busy_timeout = 3000');   // live playdates read and write a few times a second
  // seats: which device uses each family code. kind = "iPhone", "Android tablet"…; name = a label the parent gives it.
  $db->exec('CREATE TABLE IF NOT EXISTS seats (fid TEXT NOT NULL, seat INTEGER NOT NULL, device TEXT NOT NULL, kind TEXT, name TEXT, at INTEGER NOT NULL, seen INTEGER, PRIMARY KEY (fid, seat))');
  // families: owner = the parent's device (manages the family); user = RevenueCat app user id for store memberships.
  $db->exec('CREATE TABLE IF NOT EXISTS families (fid TEXT PRIMARY KEY, user TEXT, owner TEXT, at INTEGER NOT NULL)');
  return $db;
}

// ---- checking codes (public key) ----
function public_pem() {
  $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . "\x04" . b64u(PUBLIC_JWK['x']) . b64u(PUBLIC_JWK['y']);
  return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n";
}
function der_int($b) { $b = ltrim($b, "\x00"); if ($b === '' || ord($b[0]) & 0x80) $b = "\x00" . $b; return "\x02" . chr(strlen($b)) . $b; }
function verify_code($code) {
  if (!preg_match('/^([A-Za-z0-9_-]{10,})\.([A-Za-z0-9_-]{40,})$/', $code, $m)) return null;
  $raw = b64u($m[2]);
  if (strlen($raw) !== 64) return null;
  $seq = der_int(substr($raw, 0, 32)) . der_int(substr($raw, 32));
  if (openssl_verify($m[1], "\x30" . chr(strlen($seq)) . $seq, public_pem(), OPENSSL_ALGO_SHA256) !== 1) return null;
  $c = json_decode(b64u($m[1]), true);
  return is_array($c) ? $c : null;
}

// ---- making codes (private key; only family.php needs it) ----
// PUFFLING_PRIVATE_JWK: the private key as JSON (the same file the admin page uses), or a path to that file.
function private_pem() {
  $v = getenv('PUFFLING_PRIVATE_JWK');
  if (!$v) return null;
  $j = json_decode(is_file($v) ? file_get_contents($v) : $v, true);
  if (empty($j['d'])) return null;
  $d = str_pad(b64u($j['d']), 32, "\x00", STR_PAD_LEFT);
  $pt = "\x04" . b64u($j['x']) . b64u($j['y']);
  $der = hex2bin('30770201010420') . $d . hex2bin('a00a06082a8648ce3d030107a144034200') . $pt;
  return "-----BEGIN EC PRIVATE KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END EC PRIVATE KEY-----\n";
}
function sign_code(array $c) {
  $pem = private_pem();
  if (!$pem) out(['ok' => false, 'error' => 'setup'], 500);
  $payload = to_b64u(json_encode($c, JSON_UNESCAPED_SLASHES));
  openssl_sign($payload, $der, $pem, OPENSSL_ALGO_SHA256);
  // DER (r, s) → the 64-byte form browsers use
  $i = 2; $parts = [];
  for ($k = 0; $k < 2; $k++) { $len = ord($der[$i + 1]); $parts[] = str_pad(ltrim(substr($der, $i + 2, $len), "\x00"), 32, "\x00", STR_PAD_LEFT); $i += 2 + $len; }
  return $payload . '.' . to_b64u($parts[0] . $parts[1]);
}

function revoked($id) {
  $j = @file_get_contents(REVOKED_URL, false, stream_context_create(['http' => ['timeout' => 3]]));
  return in_array($id, $j ? (json_decode($j, true)['ids'] ?? []) : [], true);
}

function clean_kind($k) { $k = trim(preg_replace('/[^A-Za-z0-9 ]/', '', (string)$k)); return $k === '' ? 'Device' : substr($k, 0, 20); }
function clean_name($n) { return trim(mb_substr(preg_replace('/[\x00-\x1F<>]/u', '', (string)$n), 0, 24)); }
function family_row($fid) { $q = db()->prepare('SELECT * FROM families WHERE fid = ?'); $q->execute([$fid]); return $q->fetch(PDO::FETCH_ASSOC) ?: null; }
// A seat for this device: the one it already has, the one asked for, or the first free one.
// The first device to join a family (or the store buyer's device) becomes the parent's device that manages it.
function claim_seat($fid, $seats, $device, $want, $kind = 'Device') {
  $db = db();
  $db->exec('BEGIN IMMEDIATE');
  if (!family_row($fid)) $db->prepare('INSERT INTO families (fid, user, owner, at) VALUES (?, NULL, ?, ?)')->execute([$fid, $device, time()]);
  $q = $db->prepare('SELECT seat, device FROM seats WHERE fid = ?'); $q->execute([$fid]);
  $taken = $q->fetchAll(PDO::FETCH_KEY_PAIR);
  $mine = array_search($device, $taken, true);
  if ($mine !== false) { $db->prepare('UPDATE seats SET seen = ? WHERE fid = ? AND seat = ?')->execute([time(), $fid, $mine]); $db->exec('COMMIT'); return ['ok' => true, 'seat' => (int)$mine]; }
  if ($want) {
    if ($want < 1 || $want > $seats) { $db->exec('ROLLBACK'); return ['ok' => false, 'error' => 'bad']; }
    if (isset($taken[$want])) { $db->exec('ROLLBACK'); return ['ok' => false, 'error' => 'used']; }
  } else {
    for ($want = 1; $want <= $seats && isset($taken[$want]); $want++);
    if ($want > $seats) { $db->exec('ROLLBACK'); return ['ok' => false, 'error' => 'full']; }
  }
  $db->prepare('INSERT INTO seats (fid, seat, device, kind, at, seen) VALUES (?, ?, ?, ?, ?, ?)')->execute([$fid, $want, $device, clean_kind($kind), time(), time()]);
  $db->exec('COMMIT');
  return ['ok' => true, 'seat' => $want];
}
function seat_list($fid) {
  $q = db()->prepare('SELECT seat, device, kind, name, at, seen FROM seats WHERE fid = ? ORDER BY seat'); $q->execute([$fid]);
  return $q->fetchAll(PDO::FETCH_ASSOC);
}
function used_seats($fid) {
  $q = db()->prepare('SELECT seat FROM seats WHERE fid = ? ORDER BY seat'); $q->execute([$fid]);
  return array_map('intval', $q->fetchAll(PDO::FETCH_COLUMN));
}
