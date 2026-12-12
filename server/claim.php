<?php
// Puffling family-seat server: makes each of a family membership's 6 codes work on one phone only.
// One file, PHP 8 + SQLite (both standard on Laravel Forge). It stores the family code's id, the seat
// number, a random id the app makes up for each phone, and the time. Nothing about the child or parent.
//
//   POST claim.php   {"code":"<payload>.<signature>", "seat":3 | null, "device":"<random id>"}
//        → {"ok":true,"seat":3}   or   {"ok":false,"error":"used"|"full"|"bad"|"revoked"}
//   POST claim.php   {"code":"<payload>.<signature>", "status":true}
//        → {"ok":true,"seats":6,"used":[1,3]}
//
// Set the game's play/config.js → claimUrl to this file's address (https://…/claim.php).

const PUBLIC_JWK = ['x' => 'JuKAlV95Di2xHlUc-QRaXMQ8QBO9vQd-5TzNbA3JUXg', 'y' => '8TSk65sdE_B3ysycgFKU18CdxPRoL5fwJAfzAF8Yw44'];
const REVOKED_URL = 'https://dwoodard.github.io/puffling/play/revoked.json';
$dbPath = getenv('PUFFLING_CLAIM_DB') ?: __DIR__ . '/claims.sqlite';

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(['ok' => false, 'error' => 'post']); exit; }

function out($a, $status = 200) { http_response_code($status); echo json_encode($a); exit; }
function b64u($s) { return base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4)); }
function pem() {
  $point = "\x04" . b64u(PUBLIC_JWK['x']) . b64u(PUBLIC_JWK['y']);
  $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $point;
  return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n";
}
function derInt($b) { $b = ltrim($b, "\x00"); if ($b === '' || ord($b[0]) & 0x80) $b = "\x00" . $b; return "\x02" . chr(strlen($b)) . $b; }
function verify($code) {
  if (!preg_match('/^([A-Za-z0-9_-]{10,})\.([A-Za-z0-9_-]{40,})$/', $code, $m)) return null;
  $raw = b64u($m[2]);
  if (strlen($raw) !== 64) return null;
  $seq = derInt(substr($raw, 0, 32)) . derInt(substr($raw, 32));
  $sig = "\x30" . chr(strlen($seq)) . $seq;
  if (openssl_verify($m[1], $sig, pem(), OPENSSL_ALGO_SHA256) !== 1) return null;
  $c = json_decode(b64u($m[1]), true);
  return is_array($c) ? $c : null;
}
function revoked($id) {
  $ctx = stream_context_create(['http' => ['timeout' => 3]]);
  $j = @file_get_contents(REVOKED_URL, false, $ctx);
  $ids = $j ? (json_decode($j, true)['ids'] ?? []) : [];
  return in_array($id, $ids, true);
}

$in = json_decode(file_get_contents('php://input'), true) ?: [];
$c = verify((string)($in['code'] ?? ''));
if (!$c || ($c['k'] ?? '') !== 'plan' || empty($c['id']) || empty($c['m'])) out(['ok' => false, 'error' => 'bad'], 400);
$fid = (string)$c['id'];
$seats = max(1, min(12, (int)$c['m']));

$db = new PDO('sqlite:' . $dbPath);
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->exec('CREATE TABLE IF NOT EXISTS seats (fid TEXT NOT NULL, seat INTEGER NOT NULL, device TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (fid, seat))');

$used = function () use ($db, $fid) {
  $q = $db->prepare('SELECT seat, device FROM seats WHERE fid = ? ORDER BY seat'); $q->execute([$fid]);
  return $q->fetchAll(PDO::FETCH_KEY_PAIR);
};

if (!empty($in['status'])) out(['ok' => true, 'seats' => $seats, 'used' => array_map('intval', array_keys($used()))]);

$device = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($in['device'] ?? ''));
if (strlen($device) < 8) out(['ok' => false, 'error' => 'bad'], 400);
if (revoked($fid)) out(['ok' => false, 'error' => 'revoked'], 403);

$db->exec('BEGIN IMMEDIATE');
$taken = $used();
$mine = array_search($device, $taken, true);
if ($mine !== false) { $db->exec('COMMIT'); out(['ok' => true, 'seat' => (int)$mine]); }   // same phone again (reinstalled)
$want = isset($in['seat']) && $in['seat'] !== null ? (int)$in['seat'] : 0;
if ($want) {
  if ($want < 1 || $want > $seats) { $db->exec('ROLLBACK'); out(['ok' => false, 'error' => 'bad'], 400); }
  if (isset($taken[$want])) { $db->exec('ROLLBACK'); out(['ok' => false, 'error' => 'used'], 409); }
} else {
  for ($s = 1; $s <= $seats && isset($taken[$s]); $s++);
  if ($s > $seats) { $db->exec('ROLLBACK'); out(['ok' => false, 'error' => 'full'], 409); }
  $want = $s;
}
$db->prepare('INSERT INTO seats (fid, seat, device, at) VALUES (?, ?, ?, ?)')->execute([$fid, $want, $device, time()]);
$db->exec('COMMIT');
out(['ok' => true, 'seat' => $want]);
