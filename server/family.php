<?php
// Family codes for memberships bought in the App Store or Google Play.
// A store purchase has no code, so this checks the purchase with RevenueCat and makes the family's code here
// (6 seats, ending when the subscription does). Family members' phones renew it here when it's about to end.
//
//   POST {"action":"issue", "user":"<RevenueCat app user id>", "device":"<random id>", "fid":"<old family id, optional>"}
//        → {"ok":true,"code":"…","seat":1}   (the buyer's own device takes seat 1)
//   POST {"action":"renew", "code":"<payload>.<signature>"}
//        → {"ok":true,"code":"…"}  |  {"ok":false,"error":"ended"}
//
// Environment: PUFFLING_PRIVATE_JWK (the private key JSON or a path to it), REVENUECAT_SECRET_KEY (a secret API key,
// RevenueCat → Project settings → API keys), optional PUFFLING_FAMILY_ENTITLEMENT (default "family").
require __DIR__ . '/lib.php';
cors_json();
$in = input();

function rc_until($user) {           // when the family entitlement ends (ms), 0 if not active
  $key = getenv('REVENUECAT_SECRET_KEY');
  if (!$key) out(['ok' => false, 'error' => 'setup'], 500);
  $api = getenv('REVENUECAT_API_URL') ?: 'https://api.revenuecat.com/v1/subscribers/';
  $res = @file_get_contents($api . rawurlencode($user), false, stream_context_create(['http' => ['timeout' => 8, 'header' => "Authorization: Bearer $key\r\nAccept: application/json\r\n"]]));
  if (!$res) out(['ok' => false, 'error' => 'store'], 502);
  $e = json_decode($res, true)['subscriber']['entitlements'][getenv('PUFFLING_FAMILY_ENTITLEMENT') ?: 'family'] ?? null;
  if (!$e) return 0;
  if (empty($e['expires_date'])) return (time() + 365 * 86400) * 1000;           // lifetime
  $t = strtotime($e['expires_date']) * 1000;
  return $t > time() * 1000 ? $t : 0;
}
function family_code($fid, $until) {
  return sign_code(['k' => 'plan', 'p' => 'family', 'u' => $until, 'm' => FAMILY_SEATS, 'r' => 1, 'v' => 1, 'id' => $fid, 'iat' => (int)(microtime(true) * 1000)]);
}

$action = $in['action'] ?? '';
if ($action === 'issue') {
  $user = (string)($in['user'] ?? ''); $device = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($in['device'] ?? ''));
  if (strlen($user) < 6 || strlen($user) > 200 || strlen($device) < 8) out(['ok' => false, 'error' => 'bad'], 400);
  $until = rc_until($user);
  if (!$until) out(['ok' => false, 'error' => 'ended'], 402);
  $db = db();
  $q = $db->prepare('SELECT fid FROM families WHERE user = ?'); $q->execute([$user]);
  $fid = $q->fetchColumn();
  $old = preg_replace('/[^A-Za-z0-9]/', '', (string)($in['fid'] ?? ''));
  if (!$fid && $old) {                 // same family, new store id (reinstalled, restored purchases): keep the family's codes
    $q = $db->prepare('SELECT fid FROM families WHERE fid = ?'); $q->execute([$old]);
    if ($q->fetchColumn()) { $db->prepare('UPDATE families SET user = ?, owner = ?, at = ? WHERE fid = ?')->execute([$user, $device, time(), $old]); $fid = $old; }
  }
  if (!$fid) { $fid = 's' . substr(bin2hex(random_bytes(6)), 0, 10); $db->prepare('INSERT INTO families (fid, user, owner, at) VALUES (?, ?, ?, ?)')->execute([$fid, $user, $device, time()]); }
  else $db->prepare('UPDATE families SET owner = ? WHERE fid = ?')->execute([$device, $fid]);   // the buyer's device manages the family
  if (revoked($fid)) out(['ok' => false, 'error' => 'revoked'], 403);
  // the buyer's new phone: free their old phone's code so the family doesn't lose a spot
  $q = $db->prepare('SELECT seat FROM seats WHERE fid = ? AND device = ?'); $q->execute([$fid, $device]);
  if ($q->fetchColumn() === false && !empty($in['replace'])) $db->prepare('DELETE FROM seats WHERE fid = ? AND seat = 1')->execute([$fid]);
  $seat = claim_seat($fid, FAMILY_SEATS, $device, 0, $in['kind'] ?? 'Device');
  out(['ok' => true, 'code' => family_code($fid, $until), 'seat' => $seat['ok'] ? $seat['seat'] : 0]);
}
if ($action === 'renew') {
  $c = verify_code((string)($in['code'] ?? ''));
  if (!$c || empty($c['r']) || empty($c['id'])) out(['ok' => false, 'error' => 'bad'], 400);
  $q = db()->prepare('SELECT user FROM families WHERE fid = ?'); $q->execute([$c['id']]);
  $user = $q->fetchColumn();
  if (!$user) out(['ok' => false, 'error' => 'bad'], 404);
  if (revoked($c['id'])) out(['ok' => false, 'error' => 'revoked'], 403);
  $until = rc_until($user);
  if (!$until) out(['ok' => false, 'error' => 'ended'], 402);
  out(['ok' => true, 'code' => family_code($c['id'], $until)]);
}
out(['ok' => false, 'error' => 'bad'], 400);
