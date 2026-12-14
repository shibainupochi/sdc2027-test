<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__).'/ja/entry/lib.php';
function check_domestic(bool $ok): void { if (!$ok) throw new RuntimeException('Domestic test failed'); }
$dir=sys_get_temp_dir().'/sdc-ja-'.bin2hex(random_bytes(10));
mkdir($dir,0700);
$db=entry_db($dir);
$data=entry_validate(['category'=>'senior','team'=>'テスト','representative'=>'試験','contact'=>'test@example.org','steerer'=>'yes','ack'=>'on']);
foreach (['2027-01-31 23:59:59'=>48000,'2027-02-01 00:00:00'=>60000,'2027-02-28 23:59:59'=>60000] as $stamp=>$fee) {
    $now=new DateTimeImmutable($stamp,new DateTimeZone('Asia/Tokyo'));
    $key=bin2hex(random_bytes(24));
    $result=entry_save($db,$key,'owner',$data,$now);
    check_domestic($result['created'] && $result['row']['fee']===$fee);
    check_domestic(!entry_save($db,$key,'owner',$data,$now)['created']);
    check_domestic(entry_find($db,$key,'other')===null);
    $cfg=['notification_sender'=>'test@example.org'];
    check_domestic(!entry_notify($db,$result['row'],$cfg,fn()=>false));
    check_domestic(entry_notify($db,$result['row'],$cfg,fn()=>true));
}
check_domestic(!entry_terms(new DateTimeImmutable('2027-03-01T00:00:00+09:00'))['in_period']);
$db->prepare('UPDATE entries SET payload=? WHERE request_key=?')->execute([json_encode($data+['hotel'=>'yes']),$key]);
$replay=entry_save($db,$key,'owner',$data,$now);
check_domestic(!$replay['created'] && $replay['row']['receipt']===$result['row']['receipt']);
check_domestic((int)$db->query('SELECT count(*) FROM entries WHERE notified=1 AND notification_attempts=2')->fetchColumn()===3);
$db=null;
unlink($dir.'/domestic-entries.sqlite');
rmdir($dir);
echo "PASS domestic entry\n";
