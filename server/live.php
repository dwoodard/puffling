<?php
// Live playdates: two phones that scanned each other's QR codes swap game moves through a short-lived room.
// Each phone sends its new moves and gets the other phone's moves in one request, a few times a second.
// Stores only game moves (like "tapped a beat", "threw the ball") with a random room id and a random device id.
// Rooms are deleted after 15 minutes. No names, no accounts.
//
//   POST {"room":"<12 letters/digits>", "from":"<device id>", "since":<last seq>, "events":[{"k":"wave","d":{…},"t":<ms>}]}
//     → {"ok":true, "now":<server ms>, "seq":<new since>, "events":[{"k":…,"d":…,"t":…}]}
require __DIR__ . '/lib.php';
cors_json();
$in = input();
$room = (string)($in['room'] ?? '');
$from = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($in['from'] ?? ''));
if (!preg_match('/^[a-z0-9]{12}$/', $room) || strlen($from) < 8 || strlen($from) > 40) out(['ok' => false, 'error' => 'bad'], 400);
$since = max(0, (int)($in['since'] ?? 0));
$db = db();
$db->exec('CREATE TABLE IF NOT EXISTS live (seq INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, sender TEXT NOT NULL, at INTEGER NOT NULL, body TEXT NOT NULL)');
$db->exec('CREATE INDEX IF NOT EXISTS live_room ON live (room, seq)');
if (mt_rand(1, 40) === 1) $db->prepare('DELETE FROM live WHERE at < ?')->execute([time() - 900]);

$events = is_array($in['events'] ?? null) ? array_slice($in['events'], 0, 20) : [];
if ($events) {
  $q = $db->prepare('SELECT COUNT(*) FROM live WHERE room = ?'); $q->execute([$room]);
  if ((int)$q->fetchColumn() > 4000) out(['ok' => false, 'error' => 'full'], 429);
  $ins = $db->prepare('INSERT INTO live (room, sender, at, body) VALUES (?, ?, ?, ?)');
  $db->beginTransaction();
  foreach ($events as $e) {
    $k = (string)($e['k'] ?? '');
    if (!preg_match('/^[a-z]{1,12}$/', $k)) continue;
    $body = json_encode(['k' => $k, 'd' => is_array($e['d'] ?? null) ? $e['d'] : new stdClass(), 't' => (int)($e['t'] ?? 0)]);
    if (strlen($body) > 400) continue;
    $ins->execute([$room, $from, time(), $body]);
  }
  $db->commit();
}
$q = $db->prepare('SELECT seq, body FROM live WHERE room = ? AND seq > ? AND sender != ? ORDER BY seq LIMIT 100');
$q->execute([$room, $since, $from]);
$rows = $q->fetchAll(PDO::FETCH_ASSOC);
$q = $db->prepare('SELECT MAX(seq) FROM live WHERE room = ?'); $q->execute([$room]);
$max = (int)$q->fetchColumn();
$seq = count($rows) === 100 ? (int)end($rows)['seq'] : max($since, $max);
out(['ok' => true, 'now' => (int)round(microtime(true) * 1000), 'seq' => $seq, 'events' => array_map(fn($r) => json_decode($r['body'], true), $rows)]);
