<?php
// Family codes: each of a family membership's 6 codes works on one device, and the parent's device can see and manage them.
// Stores the family code's id, the seat number (1–6), a random id the app makes up for each device, the kind of device
// ("iPhone", "Android tablet"…), an optional label the parent gives it, and when it joined and was last seen.
//
//   POST {"code", "seat":3|null, "device", "kind"}            → {"ok":true,"seat":3} | {"ok":false,"error":"used"|"full"|"bad"|"revoked"}
//   POST {"code", "device", "action":"check"}                 → {"ok":true,"seat":3} | {"ok":false,"error":"removed"}   (each app start)
//   POST {"code", "device", "action":"status"}                → {"ok":true,"seats":6,"owner":true|false,"list":[…]} (details only for the parent's device)
//   POST {"code", "device", "action":"remove", "seat":3}      → parent's device only: frees code 3; that device loses the membership
//   POST {"code", "device", "action":"rename", "seat":3, "name":"Grandma's iPad"} → parent's device only
require __DIR__ . '/lib.php';
cors_json();
$in = input();
$c = verify_code((string)($in['code'] ?? ''));
if (!$c || ($c['k'] ?? '') !== 'plan' || empty($c['id']) || empty($c['m'])) out(['ok' => false, 'error' => 'bad'], 400);
$fid = (string)$c['id'];
$seats = max(1, min(12, (int)$c['m']));
$device = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($in['device'] ?? ''));
$action = $in['action'] ?? (!empty($in['status']) ? 'status' : 'claim');
$fam = family_row($fid);
$isOwner = $fam && $device !== '' && hash_equals((string)$fam['owner'], $device);

if ($action === 'status') {
  $list = seat_list($fid);
  if (!$isOwner) out(['ok' => true, 'seats' => $seats, 'owner' => false, 'used' => array_map(fn($r) => (int)$r['seat'], $list)]);
  out(['ok' => true, 'seats' => $seats, 'owner' => true, 'list' => array_map(fn($r) => [
    'seat' => (int)$r['seat'], 'kind' => $r['kind'] ?: 'Device', 'name' => $r['name'] ?: '', 'at' => (int)$r['at'] * 1000,
    'seen' => (int)($r['seen'] ?: $r['at']) * 1000, 'me' => hash_equals($r['device'], $device)], $list)]);
}
if (strlen($device) < 8) out(['ok' => false, 'error' => 'bad'], 400);
if ($action === 'check') {
  $q = db()->prepare('SELECT seat FROM seats WHERE fid = ? AND device = ?'); $q->execute([$fid, $device]);
  $seat = $q->fetchColumn();
  if ($seat === false) out(['ok' => false, 'error' => 'removed']);
  db()->prepare('UPDATE seats SET seen = ? WHERE fid = ? AND seat = ?')->execute([time(), $fid, $seat]);
  out(['ok' => true, 'seat' => (int)$seat, 'owner' => $isOwner]);
}
if ($action === 'remove' || $action === 'rename') {
  if (!$isOwner) out(['ok' => false, 'error' => 'owner'], 403);
  $seat = (int)($in['seat'] ?? 0);
  if ($action === 'remove') {
    $q = db()->prepare('SELECT device FROM seats WHERE fid = ? AND seat = ?'); $q->execute([$fid, $seat]);
    if ($q->fetchColumn() === $device) out(['ok' => false, 'error' => 'self'], 400);       // the parent's own device stays
    db()->prepare('DELETE FROM seats WHERE fid = ? AND seat = ?')->execute([$fid, $seat]);
  } else {
    db()->prepare('UPDATE seats SET name = ? WHERE fid = ? AND seat = ?')->execute([clean_name($in['name'] ?? ''), $fid, $seat]);
  }
  out(['ok' => true]);
}
if (revoked($fid)) out(['ok' => false, 'error' => 'revoked'], 403);
$r = claim_seat($fid, $seats, $device, isset($in['seat']) && $in['seat'] !== null ? (int)$in['seat'] : 0, $in['kind'] ?? 'Device');
out($r, $r['ok'] ? 200 : ($r['error'] === 'bad' ? 400 : 409));
