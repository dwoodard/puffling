<?php
// Family codes: makes each of a family membership's 6 codes work on one phone or tablet only.
// Stores the family code's id, the seat number (1–6), a random id the app makes up for each device, and the time.
//
//   POST {"code":"<payload>.<signature>", "seat":3 | null, "device":"<random id>"} → {"ok":true,"seat":3} | {"ok":false,"error":"used"|"full"|"bad"|"revoked"}
//   POST {"code":"<payload>.<signature>", "status":true}                          → {"ok":true,"seats":6,"used":[1,3]}
require __DIR__ . '/lib.php';
cors_json();
$in = input();
$c = verify_code((string)($in['code'] ?? ''));
if (!$c || ($c['k'] ?? '') !== 'plan' || empty($c['id']) || empty($c['m'])) out(['ok' => false, 'error' => 'bad'], 400);
$fid = (string)$c['id'];
$seats = max(1, min(12, (int)$c['m']));
if (!empty($in['status'])) out(['ok' => true, 'seats' => $seats, 'used' => used_seats($fid)]);
$device = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($in['device'] ?? ''));
if (strlen($device) < 8) out(['ok' => false, 'error' => 'bad'], 400);
if (revoked($fid)) out(['ok' => false, 'error' => 'revoked'], 403);
$r = claim_seat($fid, $seats, $device, isset($in['seat']) && $in['seat'] !== null ? (int)$in['seat'] : 0);
out($r, $r['ok'] ? 200 : ($r['error'] === 'bad' ? 400 : 409));
