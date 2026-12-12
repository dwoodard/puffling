<?php
// Shared by claim.php and family.php. PHP 8 + OpenSSL + SQLite (standard on Laravel Forge).
const PUBLIC_JWK = ['x' => 'JuKAlV95Di2xHlUc-QRaXMQ8QBO9vQd-5TzNbA3JUXg', 'y' => '8TSk65sdE_B3ysycgFKU18CdxPRoL5fwJAfzAF8Yw44'];
const REVOKED_URL = 'https://dwoodard.github.io/puffling/play/revoked.json';
const FAMILY_SEATS = 6;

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
  $db = new PDO('sqlite:' . (getenv('PUFFLING_CLAIM_DB') ?: dirname(__DIR__) . '/puffling-claims.sqlite'));
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $db->exec('CREATE TABLE IF NOT EXISTS seats (fid TEXT NOT NULL, seat INTEGER NOT NULL, device TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (fid, seat))');
  $db->exec('CREATE TABLE IF NOT EXISTS families (fid TEXT PRIMARY KEY, user TEXT NOT NULL, at INTEGER NOT NULL)');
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

// A seat for this device: the one it already has, the one asked for, or the first free one.
function claim_seat($fid, $seats, $device, $want) {
  $db = db();
  $db->exec('BEGIN IMMEDIATE');
  $q = $db->prepare('SELECT seat, device FROM seats WHERE fid = ?'); $q->execute([$fid]);
  $taken = $q->fetchAll(PDO::FETCH_KEY_PAIR);
  $mine = array_search($device, $taken, true);
  if ($mine !== false) { $db->exec('COMMIT'); return ['ok' => true, 'seat' => (int)$mine]; }
  if ($want) {
    if ($want < 1 || $want > $seats) { $db->exec('ROLLBACK'); return ['ok' => false, 'error' => 'bad']; }
    if (isset($taken[$want])) { $db->exec('ROLLBACK'); return ['ok' => false, 'error' => 'used']; }
  } else {
    for ($want = 1; $want <= $seats && isset($taken[$want]); $want++);
    if ($want > $seats) { $db->exec('ROLLBACK'); return ['ok' => false, 'error' => 'full']; }
  }
  $db->prepare('INSERT INTO seats (fid, seat, device, at) VALUES (?, ?, ?, ?)')->execute([$fid, $want, $device, time()]);
  $db->exec('COMMIT');
  return ['ok' => true, 'seat' => $want];
}
function used_seats($fid) {
  $q = db()->prepare('SELECT seat FROM seats WHERE fid = ? ORDER BY seat'); $q->execute([$fid]);
  return array_map('intval', $q->fetchAll(PDO::FETCH_COLUMN));
}
