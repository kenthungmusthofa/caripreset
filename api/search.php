<?php
declare(strict_types=1);

/**
 * CariPreset — Endpoint PHP Lokal (Laragon / Apache) di /api/search.php
 * Memindai Caption/Deskripsi, Bio Kreator, dan Komentar dari video YouTube & TikTok.
 * Skema respons identik 100% dengan Cloudflare Pages Function (functions/api/search.js).
 */

@set_time_limit(25);
@ini_set('display_errors', '0');
error_reporting(E_ALL);

const CP_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function cp_send_json(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('X-Content-Type-Options: nosniff');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    exit;
}

/* ==========================================================================
   1. NORMALISASI TEKS BERGAYA UNICODE (SMALL-CAPS & FONT MATEMATIKA)
   ========================================================================== */
function cp_normalize_stylized(string $input): string
{
    if ($input === '') {
        return '';
    }
    $s = $input;
    if (class_exists('Normalizer')) {
        $norm = \Normalizer::normalize($s, \Normalizer::FORM_KD);
        if (is_string($norm)) {
            $s = $norm;
        }
    }
    $s = preg_replace('/\p{Mn}+/u', '', $s) ?? $s;

    static $map = [
        'ᴀ' => 'a', 'ʙ' => 'b', 'ᴄ' => 'c', 'ᴅ' => 'd', 'ᴇ' => 'e', 'ғ' => 'f', 'ɢ' => 'g',
        'ʜ' => 'h', 'ɪ' => 'i', 'ᴊ' => 'j', 'ᴋ' => 'k', 'ʟ' => 'l', 'ᴍ' => 'm', 'ɴ' => 'n',
        'ᴏ' => 'o', 'ᴘ' => 'p', 'ǫ' => 'q', 'ʀ' => 'r', 's' => 's', 'ѕ' => 's', 'ᴛ' => 't',
        'ᴜ' => 'u', 'ᴠ' => 'v', 'ᴡ' => 'w', 'x' => 'x', 'ʏ' => 'y', 'ᴢ' => 'z',
        // Fallback huruf matematika tebal/sans bila ekstensi intl belum aktif di PHP
        '𝐀'=>'a','𝐁'=>'b','𝐂'=>'c','𝐃'=>'d','𝐄'=>'e','𝐅'=>'f','𝐆'=>'g','𝐇'=>'h','𝐈'=>'i','𝐉'=>'j','𝐊'=>'k','𝐋'=>'l','𝐌'=>'m','𝐍'=>'n','𝐎'=>'o','𝐏'=>'p','𝐐'=>'q','𝐑'=>'r','𝐒'=>'s','𝐓'=>'t','𝐔'=>'u','𝐕'=>'v','𝐖'=>'w','𝐗'=>'x','𝐘'=>'y','𝐙'=>'z',
        '𝐚'=>'a','𝐛'=>'b','𝐜'=>'c','𝐝'=>'d','𝐞'=>'e','𝐟'=>'f','𝐠'=>'g','𝐡'=>'h','𝐢'=>'i','𝐣'=>'j','𝐤'=>'k','𝐥'=>'l','𝐦'=>'m','𝐧'=>'n','𝐨'=>'o','𝐩'=>'p','𝐪'=>'q','𝐫'=>'r','𝐬'=>'s','𝐭'=>'t','𝐮'=>'u','𝐯'=>'v','𝐰'=>'w','𝐱'=>'x','𝐲'=>'y','𝐳'=>'z',
        '𝗔'=>'a','𝗕'=>'b','𝗖'=>'c','𝗗'=>'d','𝗘'=>'e','𝗙'=>'f','𝗚'=>'g','𝗛'=>'h','𝗜'=>'i','𝗝'=>'j','𝗞'=>'k','𝗟'=>'l','𝗠'=>'m','𝗡'=>'n','𝗢'=>'o','𝗣'=>'p','𝗤'=>'q','𝗥'=>'r','𝗦'=>'s','𝗧'=>'t','𝗨'=>'u','𝗩'=>'v','𝗪'=>'w','𝗫'=>'x','𝗬'=>'y','𝗭'=>'z',
        '𝗮'=>'a','𝗯'=>'b','𝗰'=>'c','𝗱'=>'d','𝗲'=>'e','𝗳'=>'f','𝗴'=>'g','𝗵'=>'h','𝗶'=>'i','𝗷'=>'j','𝗸'=>'k','𝗹'=>'l','𝗺'=>'m','𝗻'=>'n','𝗼'=>'o','𝗽'=>'p','𝗾'=>'q','𝗿'=>'r','𝘀'=>'s','𝘁'=>'t','𝘂'=>'u','𝘃'=>'v','𝘄'=>'w','𝘅'=>'x','𝘆'=>'y','𝘇'=>'z',
        '𝟶'=>'0','𝟷'=>'1','𝟸'=>'2','𝟹'=>'3','𝟺'=>'4','𝟻'=>'5','𝟼'=>'6','𝟽'=>'7','𝟾'=>'8','𝟿'=>'9',
        '𝟎'=>'0','𝟏'=>'1','𝟐'=>'2','𝟑'=>'3','𝟒'=>'4','𝟓'=>'5','𝟔'=>'6','𝟕'=>'7','𝟖'=>'8','𝟗'=>'9',
        '𝟬'=>'0','𝟭'=>'1','𝟮'=>'2','𝟯'=>'3','𝟰'=>'4','𝟱'=>'5','𝟲'=>'6','𝟳'=>'7','𝟴'=>'8','𝟵'=>'9',
    ];

    $s = strtr($s, $map);
    return function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s);
}

/* ==========================================================================
   2. VALIDASI & DETEKSI URL VIDEO YOUTUBE / TIKTOK
   ========================================================================== */
function cp_extract_yt_id(array $parsed): ?string
{
    $host = strtolower((string)($parsed['host'] ?? ''));
    $path = (string)($parsed['path'] ?? '');
    $query = (string)($parsed['query'] ?? '');
    $id = '';

    if ($host === 'youtu.be') {
        $parts = array_values(array_filter(explode('/', $path)));
        $id = $parts[0] ?? '';
    } elseif ($path === '/watch') {
        parse_str($query, $q);
        $id = is_string($q['v'] ?? null) ? $q['v'] : '';
    } elseif (preg_match('#^/(?:shorts|embed|live|v)/([A-Za-z0-9_-]{11})(?:[/?\#]|$)#', $path, $m)) {
        $id = $m[1];
    }

    return preg_match('/^[A-Za-z0-9_-]{11}$/', $id) ? $id : null;
}

function cp_inspect_tt_shape(array $parsed): array
{
    $host = strtolower((string)($parsed['host'] ?? ''));
    $path = (string)($parsed['path'] ?? '');
    $query = (string)($parsed['query'] ?? '');

    if ($host === 'vt.tiktok.com' || $host === 'vm.tiktok.com') {
        $parts = array_values(array_filter(explode('/', $path)));
        $code = $parts[0] ?? '';
        return strlen($code) >= 4 ? ['valid' => true, 'isShort' => true, 'username' => '', 'videoId' => ''] : ['valid' => false];
    }

    if (preg_match('#^/t/([A-Za-z0-9_-]{4,})#', $path)) {
        return ['valid' => true, 'isShort' => true, 'username' => '', 'videoId' => ''];
    }

    if (preg_match('#^/@([^/]+)/(?:video|photo)/(\d{10,24})#', $path, $m)) {
        return [
            'valid' => true,
            'isShort' => false,
            'username' => $m[1] !== '_' ? $m[1] : '',
            'videoId' => $m[2],
        ];
    }

    if (preg_match('#^/(?:video|v)/(\d{10,24})#', $path, $m)) {
        return ['valid' => true, 'isShort' => false, 'username' => '', 'videoId' => $m[1]];
    }

    parse_str($query, $q);
    $itemParam = (string)($q['share_item_id'] ?? ($q['item_id'] ?? ''));
    if (preg_match('/^\d{10,24}$/', $itemParam)) {
        return ['valid' => true, 'isShort' => false, 'username' => '', 'videoId' => $itemParam];
    }

    return ['valid' => false];
}

function cp_validate_input_url(string $raw): array
{
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return ['error' => 'Tempel link video TikTok atau YouTube terlebih dahulu.', 'code' => 'EMPTY_URL', 'status' => 400];
    }
    if (strlen($trimmed) > 2048) {
        return ['error' => 'Link terlalu panjang atau tidak valid.', 'code' => 'INVALID_URL', 'status' => 400];
    }

    if (preg_match('#https?://[^\s"\'<>]+#i', $trimmed, $m)) {
        $candidate = $m[0];
    } else {
        $candidate = $trimmed;
    }

    if (!preg_match('#^https?://#i', $candidate)) {
        if (preg_match('#^(?:www\.|m\.|music\.|vt\.|vm\.)?(?:youtube\.com|youtu\.be|tiktok\.com)/#i', $candidate)) {
            $candidate = 'https://' . $candidate;
        } else {
            return [
                'error' => 'Link tidak valid. Gunakan link video YouTube (youtube.com / youtu.be) atau TikTok (tiktok.com / vt.tiktok.com).',
                'code' => 'INVALID_URL',
                'status' => 400,
            ];
        }
    }

    $candidate = preg_replace('/[),.!;:\'"\]>]+$/', '', $candidate) ?? $candidate;
    $parsed = parse_url($candidate);
    if (!is_array($parsed) || empty($parsed['host'])) {
        return ['error' => 'Format link tidak valid. Periksa kembali tautan video yang ditempel.', 'code' => 'INVALID_URL', 'status' => 400];
    }

    $scheme = strtolower((string)($parsed['scheme'] ?? ''));
    $host = strtolower((string)$parsed['host']);
    if (!in_array($scheme, ['http', 'https'], true)) {
        return ['error' => 'Link tidak valid. Pastikan link diawali https:// atau http://.', 'code' => 'INVALID_URL', 'status' => 400];
    }

    $ytHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'];
    $ttHosts = ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vt.tiktok.com', 'vm.tiktok.com'];

    if (in_array($host, $ytHosts, true)) {
        $vid = cp_extract_yt_id($parsed);
        if ($vid === null) {
            return [
                'error' => 'Link YouTube ini bukan halaman video. Tempel link video atau Shorts YouTube yang berisi preset.',
                'code' => 'NOT_VIDEO_URL',
                'status' => 422,
            ];
        }
        return ['platform' => 'YouTube', 'url' => $candidate, 'videoId' => $vid];
    }

    if (in_array($host, $ttHosts, true)) {
        $shape = cp_inspect_tt_shape($parsed);
        if (empty($shape['valid'])) {
            return [
                'error' => 'Link TikTok ini bukan halaman video. Tempel link video TikTok (misalnya tiktok.com/@kreator/video/... atau vt.tiktok.com/...).',
                'code' => 'NOT_VIDEO_URL',
                'status' => 422,
            ];
        }
        return array_merge(['platform' => 'TikTok', 'url' => $candidate], $shape);
    }

    return [
        'error' => 'Platform tidak didukung. Hanya link video YouTube dan TikTok yang dapat dicari presetnya.',
        'code' => 'UNSUPPORTED_PLATFORM',
        'status' => 422,
    ];
}

/* ==========================================================================
   3. HTTP CLIENT PARALEL (cURL) & HELPER JSON
   ========================================================================== */
function cp_http_request(string $url, array $opts = [], float $timeoutSec = 8.5): array
{
    $listRes = cp_http_multi([
        'single' => array_merge($opts, ['url' => $url, 'timeout' => $timeoutSec]),
    ]);
    return $listRes['single'];
}

/**
 * @param array<string, array{url:string, method?:string, headers?:list<string>, body?:string, follow?:bool, timeout?:float}> $requests
 * @return array<string, array{ok:bool, status:int, text:string, location:string}>
 */
function cp_http_multi(array $requests): array
{
    if (empty($requests)) {
        return [];
    }

    $mh = curl_multi_init();
    $handles = [];
    $headersOut = [];

    foreach ($requests as $key => $req) {
        $ch = curl_init();
        $headersOut[$key] = ['location' => ''];
        $method = strtoupper((string)($req['method'] ?? 'GET'));
        $follow = (bool)($req['follow'] ?? true);
        $timeout = (float)($req['timeout'] ?? 8.0);
        $hdrs = array_merge([
            'Accept-Language: id-ID,id;q=0.9,en-US;q=0.8',
        ], $req['headers'] ?? []);

        curl_setopt_array($ch, [
            CURLOPT_URL => $req['url'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_USERAGENT => CP_USER_AGENT,
            CURLOPT_HTTPHEADER => $hdrs,
            CURLOPT_FOLLOWLOCATION => $follow,
            CURLOPT_MAXREDIRS => 4,
            CURLOPT_CONNECTTIMEOUT_MS => (int)min(4000, $timeout * 1000),
            CURLOPT_TIMEOUT_MS => (int)max(1000, $timeout * 1000),
            CURLOPT_ENCODING => '',
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_SSL_VERIFYHOST => 0,
            CURLOPT_HEADERFUNCTION => static function ($curl, string $headerLine) use (&$headersOut, $key): int {
                if (stripos($headerLine, 'location:') === 0) {
                    $headersOut[$key]['location'] = trim(substr($headerLine, 9));
                }
                return strlen($headerLine);
            },
        ]);

        if ($method === 'POST') {
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, (string)($req['body'] ?? ''));
        }

        curl_multi_add_handle($mh, $ch);
        $handles[$key] = $ch;
    }

    $active = null;
    do {
        $mrc = curl_multi_exec($mh, $active);
        if ($active) {
            curl_multi_select($mh, 0.25);
        }
    } while ($active && $mrc === CURLM_OK);

    $results = [];
    foreach ($handles as $key => $ch) {
        $body = (string)curl_multi_getcontent($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $results[$key] = [
            'ok' => $status >= 200 && $status < 300,
            'status' => $status,
            'text' => $body,
            'location' => $headersOut[$key]['location'],
        ];
        curl_multi_remove_handle($mh, $ch);
        curl_close($ch);
    }

    curl_multi_close($mh);
    return $results;
}

function cp_extract_balanced_json(string $html, string $marker): ?array
{
    $idx = strpos($html, $marker);
    if ($idx === false) {
        return null;
    }
    $braceStart = strpos($html, '{', $idx + strlen($marker));
    if ($braceStart === false) {
        return null;
    }

    $len = strlen($html);
    $depth = 0;
    $inStr = false;
    $esc = false;

    for ($i = $braceStart; $i < $len; $i++) {
        $ch = $html[$i];
        if ($inStr) {
            if ($esc) {
                $esc = false;
            } elseif ($ch === '\\') {
                $esc = true;
            } elseif ($ch === '"') {
                $inStr = false;
            }
            continue;
        }
        if ($ch === '"') {
            $inStr = true;
        } elseif ($ch === '{') {
            $depth++;
        } elseif ($ch === '}') {
            $depth--;
            if ($depth === 0) {
                $slice = substr($html, $braceStart, $i - $braceStart + 1);
                $decoded = json_decode($slice, true);
                return is_array($decoded) ? $decoded : null;
            }
        }
    }
    return null;
}

function cp_decode_entities(string $s): string
{
    $s = str_replace(['\\u0026', '\\u002F', '\\/'], ['&', '/', '/'], $s);
    return html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

function cp_unwrap_redirect(string $rawUrl): string
{
    $clean = trim(cp_decode_entities($rawUrl));
    $clean = preg_replace('/[),.!;:\'"\]>*]+$/', '', $clean) ?? $clean;
    $parsed = parse_url($clean);
    if (is_array($parsed) && !empty($parsed['host'])) {
        $host = strtolower((string)$parsed['host']);
        $path = (string)($parsed['path'] ?? '');
        if ((str_ends_with($host, 'youtube.com') && $path === '/redirect') || $host === 'l.tiktok.com') {
            parse_str((string)($parsed['query'] ?? ''), $q);
            $target = (string)($q['q'] ?? ($q['u'] ?? ''));
            if (preg_match('#^https?://#i', $target)) {
                $clean = trim($target);
            }
        }
    }
    return $clean;
}

function cp_is_safe_public_url(string $urlStr): bool
{
    $p = parse_url($urlStr);
    if (!is_array($p) || empty($p['host']) || empty($p['scheme'])) {
        return false;
    }
    $scheme = strtolower((string)$p['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') {
        return false;
    }
    $h = strtolower((string)$p['host']);
    if (
        $h === 'localhost' ||
        str_ends_with($h, '.local') ||
        str_ends_with($h, '.test') ||
        str_ends_with($h, '.internal') ||
        preg_match('/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/', $h) ||
        $h === '[::1]'
    ) {
        return false;
    }
    return str_contains($h, '.');
}

/* ==========================================================================
   4. KLASIFIKASI PRESET (5 MB) VS XML & DETEKSI KONTEKS
   ========================================================================== */
const CP_PRESET_HOSTS = ['alight.link', 'alightcreative.com', 'alightmotion.app.link'];
const CP_XML_HOSTS = [
    'drive.google.com', 'docs.google.com', 'mediafire.com', 'sfile.mobi',
    'dropbox.com', 'dl.dropboxusercontent.com', 'mega.nz', 'terabox.com',
    '1024terabox.com', 'teraboxapp.com', 'pixeldrain.com', 'pastebin.com',
    'gist.github.com', 'raw.githubusercontent.com', 'catbox.moe', 'files.catbox.moe',
];
const CP_SHORTENER_HOSTS = [
    'bit.ly', 's.id', 'tinyurl.com', 'cutt.ly', 'is.gd', 'rb.gy',
    'shorturl.at', 'rebrand.ly', 't.co', 'tiny.cc',
];
const CP_BIO_HUB_HOSTS = [
    'linktr.ee', 'lynk.id', 'heylink.me', 'bio.link', 'msha.ke',
    'beacons.ai', 'taplink.cc', 'desty.page', 'carrd.co',
];
const CP_IGNORED_HOSTS = [
    'youtube.com', 'youtu.be', 'ytimg.com', 'ggpht.com', 'gstatic.com',
    'googleapis.com', 'accounts.google.com', 'support.google.com',
    'play.google.com', 'apps.apple.com', 'tiktok.com', 'tiktokcdn.com',
    'tiktokv.com', 'ttwstatic.com', 'instagram.com', 'facebook.com',
    'fb.watch', 'twitter.com', 'x.com', 'threads.net', 'wa.me',
    'whatsapp.com', 'saweria.co', 'trakteer.id', 'sociabuzz.com',
    'ko-fi.com', 'shopee.co.id', 'shp.ee', 'tokopedia.com',
    'lazada.co.id', 'discord.gg', 'discord.com', 'spotify.com',
    'open.spotify.com', 'soundcloud.com',
];

function cp_host_matches(string $host, array $list): bool
{
    $h = preg_replace('/^www\./', '', strtolower($host)) ?? strtolower($host);
    foreach ($list as $d) {
        if ($h === $d || str_ends_with($h, '.' . $d)) {
            return true;
        }
    }
    return false;
}

function cp_extract_raw_links(string $text, string $source, string $sourceDetail = ''): array
{
    if ($text === '') {
        return [];
    }
    $cleanText = cp_decode_entities($text);
    $lines = preg_split('/\r?\n/', $cleanText) ?: [];
    $discovered = [];
    $currentNumber = null;
    $lastHeadingHint = '';

    $bareRegex = '#(?:https?://[^\s"\'<>]+|(?:(?:www\.)?(?:alight\.link|alightcreative\.com/am/share|drive\.google\.com/(?:file|drive|open)|docs\.google\.com/uc|mediafire\.com/(?:file|download|folder)|sfile\.mobi|dropbox\.com/s|mega\.nz/(?:file|folder)|linktr\.ee|lynk\.id|heylink\.me|bio\.link|msha\.ke|beacons\.ai|taplink\.cc|desty\.page|bit\.ly|s\.id|tinyurl\.com|cutt\.ly|shorturl\.at)/[^\s"\'<>]+))#iu';

    foreach ($lines as $i => $rawLine) {
        $line = trim($rawLine);
        if ($line === '') {
            continue;
        }

        $normLine = cp_normalize_stylized($line);
        if (preg_match('/^(?:preset\s*#?\s*)?(\d{1,2})\s*[.):\-]/i', $normLine, $nm)) {
            $currentNumber = (int)$nm[1];
        }

        if (!preg_match($bareRegex, $line)) {
            if (preg_match('/\b(xml|5\s*mb|5mb|preset|dibawah|diatas|bawah|atas|sound|lagu|tutorial|cara\s+pasang)\b/i', $normLine)) {
                $lastHeadingHint = $normLine;
            }
            continue;
        }

        $prevNorm = $i > 0 ? cp_normalize_stylized($lines[$i - 1]) : '';
        $contextNorm = trim($lastHeadingHint . ' ' . $prevNorm . ' ' . $normLine);

        if (preg_match_all($bareRegex, $line, $matches)) {
            foreach ($matches[0] as $raw) {
                if (!preg_match('#^https?://#i', $raw)) {
                    $raw = 'https://' . ltrim($raw, '/');
                }
                $unwrapped = cp_unwrap_redirect($raw);
                if (!cp_is_safe_public_url($unwrapped)) {
                    continue;
                }
                $discovered[] = [
                    'url' => $unwrapped,
                    'source' => $source,
                    'sourceDetail' => $sourceDetail !== '' ? $sourceDetail : $source,
                    'contextNorm' => $contextNorm,
                    'lineNorm' => $normLine,
                    'customTitle' => '',
                    'itemNumber' => $currentNumber,
                ];
            }
        }
    }

    return $discovered;
}

function cp_resolve_url_relative(string $base, string $rel): string
{
    if (preg_match('#^https?://#i', $rel)) {
        return $rel;
    }
    $p = parse_url($base);
    if (!is_array($p) || empty($p['scheme']) || empty($p['host'])) {
        return $rel;
    }
    $origin = $p['scheme'] . '://' . $p['host'] . (isset($p['port']) ? ':' . $p['port'] : '');
    if (str_starts_with($rel, '/')) {
        return $origin . $rel;
    }
    return $origin . '/' . $rel;
}

function cp_resolve_shortener(string $urlStr): string
{
    $current = $urlStr;
    for ($hop = 0; $hop < 3; $hop++) {
        if (!cp_is_safe_public_url($current)) {
            break;
        }
        $res = cp_http_multi([
            'r' => ['url' => $current, 'follow' => false, 'timeout' => 2.6],
        ])['r'];
        if ($res['status'] >= 300 && $res['status'] < 400 && $res['location'] !== '') {
            $nextUrl = cp_resolve_url_relative($current, $res['location']);
            if (!cp_is_safe_public_url($nextUrl)) {
                break;
            }
            $current = $nextUrl;
            $nh = preg_replace('/^www\./', '', strtolower((string)(parse_url($current, PHP_URL_HOST) ?? ''))) ?? '';
            if (!in_array($nh, CP_SHORTENER_HOSTS, true)) {
                break;
            }
            continue;
        }
        break;
    }
    return $current;
}

function cp_classify_entry(array $entry): ?array
{
    $p = parse_url((string)$entry['url']);
    if (!is_array($p) || empty($p['host'])) {
        return null;
    }

    $host = preg_replace('/^www\./', '', strtolower((string)$p['host'])) ?? strtolower((string)$p['host']);
    $pathnameOnly = strtolower((string)($p['path'] ?? ''));
    $pathLower = $pathnameOnly . (isset($p['query']) ? '?' . strtolower((string)$p['query']) : '');
    $ctx = (string)($entry['contextNorm'] ?? '');
    $line = (string)($entry['lineNorm'] ?? '');

    if (cp_host_matches($host, CP_IGNORED_HOSTS)) {
        return null;
    }

    if (preg_match('/\.(?:mp3|mp4|m4a|wav|ogg|flac|aac|mov|mkv|webm|jpg|jpeg|png|webp|gif|apk|exe)$/i', $pathnameOnly)) {
        return null;
    }

    if ($host === 't.me' || $host === 'telegram.me') {
        if (preg_match('/\b(order|prem|langganan|jual|beli|murah|testi)\b/', $ctx)) {
            return null;
        }
        if (!preg_match('/\b(preset|xml|5\s*mb|5mb)\b/', $ctx)) {
            return null;
        }
    }

    if (
        preg_match('/\b(cara\s+pakai|cara\s+pasang|tutorial|sound\b|lagu\b|audio\b|mentahan\s+lagu|subscribe|donasi)\b/', $line) &&
        !cp_host_matches($host, CP_PRESET_HOSTS) &&
        !str_contains($pathLower, '.xml')
    ) {
        return null;
    }

    $type = null;
    $subtitle = '';

    if (cp_host_matches($host, CP_PRESET_HOSTS)) {
        $type = 'Preset';
        $subtitle = 'Preset Alight Motion (5 MB)';
    } elseif (preg_match('/\.xml(?:$|[?&#\/])/i', $pathLower)) {
        $type = 'XML';
        $subtitle = 'File Preset XML · ' . $host;
    } elseif (preg_match('/\b(xml|di\s*atas\s*5\s*mb|atas\s*5\s*mb|>\s*5\s*mb)\b/', $line)) {
        $type = 'XML';
        $subtitle = 'File Preset XML · ' . $host;
    } elseif (preg_match('/\b(5\s*mb|5mb|di\s*bawah\s*5|bawah\s*5|alight\s*motion|preset)\b/', $line) && !in_array($host, CP_BIO_HUB_HOSTS, true)) {
        if (cp_host_matches($host, CP_XML_HOSTS) && (!preg_match('/\b(5\s*mb|5mb|bawah\s*5)\b/', $line) || preg_match('/\bxml\b/', $ctx))) {
            $type = 'XML';
            $subtitle = 'File Preset XML · ' . $host;
        } else {
            $type = cp_host_matches($host, CP_XML_HOSTS) ? 'XML' : 'Preset';
            $subtitle = $type === 'XML' ? ('File Preset XML · ' . $host) : ('Tautan Preset · ' . $host);
        }
    } elseif (cp_host_matches($host, CP_XML_HOSTS)) {
        $type = 'XML';
        $provider = str_contains($host, 'google') ? 'Google Drive'
            : (str_contains($host, 'mediafire') ? 'MediaFire'
            : (str_contains($host, 'sfile') ? 'Sfile.mobi'
            : (str_contains($host, 'dropbox') ? 'Dropbox'
            : (str_contains($host, 'mega.nz') ? 'MEGA' : $host))));
        $subtitle = 'File Preset XML · ' . $provider;
    } elseif (in_array($host, CP_BIO_HUB_HOSTS, true)) {
        if (($entry['source'] ?? '') === 'Bio' || preg_match('/\b(preset|xml|5\s*mb|5mb|am|alight)\b/', $ctx)) {
            $type = 'Preset';
            $subtitle = 'Kumpulan Preset di Bio · ' . $host;
        }
    } elseif (in_array($host, CP_SHORTENER_HOSTS, true)) {
        if (preg_match('/\bxml\b/', $ctx)) {
            $type = 'XML';
            $subtitle = 'Tautan Singkat XML · ' . $host;
        } elseif (preg_match('/\b(preset|5\s*mb|5mb|alight|am)\b/', $ctx)) {
            $type = 'Preset';
            $subtitle = 'Tautan Singkat Preset · ' . $host;
        }
    }

    if ($type === null) {
        return null;
    }

    $title = trim((string)($entry['customTitle'] ?? ''));
    if ($title === '') {
        $num = $entry['itemNumber'] ?? null;
        if (is_int($num) && $num > 0) {
            $title = $type === 'Preset' ? "Preset #{$num} (5 MB)" : "File XML #{$num}";
        } else {
            $title = $subtitle;
        }
    }

    return [
        'type' => $type,
        'title' => $title,
        'url' => (string)$entry['url'],
        'host' => $host,
        'source' => (string)$entry['source'],
        'sourceDetail' => (string)($entry['sourceDetail'] ?: $entry['source']),
    ];
}

function cp_process_candidates(array $rawCandidates): array
{
    $hubUrls = [];
    foreach ($rawCandidates as $c) {
        $h = preg_replace('/^www\./', '', strtolower((string)(parse_url($c['url'], PHP_URL_HOST) ?? ''))) ?? '';
        if (in_array($h, CP_BIO_HUB_HOSTS, true) && !in_array($c['url'], $hubUrls, true) && count($hubUrls) < 2) {
            $hubUrls[] = $c['url'];
        }
    }

    $expanded = $rawCandidates;
    if (!empty($hubUrls)) {
        $hubReqs = [];
        foreach ($hubUrls as $idx => $u) {
            $hubReqs['hub_' . $idx] = ['url' => $u, 'timeout' => 3.6];
        }
        $hubRes = cp_http_multi($hubReqs);
        foreach ($hubRes as $res) {
            if (!$res['ok'] || $res['text'] === '') {
                continue;
            }
            if (preg_match_all('#<a[^>]+href=["\'](https?://[^"\'<>]+)["\'][^>]*>([\s\S]*?)</a>#i', $res['text'], $am, PREG_SET_ORDER)) {
                foreach ($am as $m) {
                    $href = cp_unwrap_redirect($m[1]);
                    $label = trim(preg_replace('/\s+/', ' ', strip_tags($m[2])) ?? '');
                    if (!cp_is_safe_public_url($href)) {
                        continue;
                    }
                    $expanded[] = [
                        'url' => $href,
                        'source' => 'Bio',
                        'sourceDetail' => 'Halaman Bio Kreator',
                        'contextNorm' => cp_normalize_stylized($label),
                        'lineNorm' => cp_normalize_stylized($label),
                        'customTitle' => function_exists('mb_substr') ? mb_substr($label, 0, 70, 'UTF-8') : substr($label, 0, 70),
                        'itemNumber' => null,
                    ];
                }
            }
            if (preg_match_all('#"url"\s*:\s*"(https?:\\\\?/\\\\?/[^"]+)"#', $res['text'], $jm)) {
                foreach ($jm[1] as $jUrl) {
                    $href = cp_unwrap_redirect($jUrl);
                    if (!cp_is_safe_public_url($href)) {
                        continue;
                    }
                    $expanded[] = [
                        'url' => $href,
                        'source' => 'Bio',
                        'sourceDetail' => 'Halaman Bio Kreator',
                        'contextNorm' => 'preset bio',
                        'lineNorm' => 'preset bio',
                        'customTitle' => '',
                        'itemNumber' => null,
                    ];
                }
            }
        }
    }

    $shortCount = 0;
    foreach ($expanded as &$entry) {
        $h = preg_replace('/^www\./', '', strtolower((string)(parse_url($entry['url'], PHP_URL_HOST) ?? ''))) ?? '';
        if (in_array($h, CP_SHORTENER_HOSTS, true) && $shortCount < 6) {
            $shortCount++;
            $entry['url'] = cp_resolve_shortener($entry['url']);
        }
    }
    unset($entry);

    $hasDirectFromBio = false;
    foreach ($expanded as $e) {
        if (($e['source'] ?? '') !== 'Bio') {
            continue;
        }
        $h = preg_replace('/^www\./', '', strtolower((string)(parse_url($e['url'], PHP_URL_HOST) ?? ''))) ?? '';
        if (cp_host_matches($h, CP_PRESET_HOSTS) || cp_host_matches($h, CP_XML_HOSTS)) {
            $hasDirectFromBio = true;
            break;
        }
    }

    $deduped = [];
    foreach ($expanded as $entry) {
        $h = preg_replace('/^www\./', '', strtolower((string)(parse_url($entry['url'], PHP_URL_HOST) ?? ''))) ?? '';
        if ($hasDirectFromBio && in_array($h, CP_BIO_HUB_HOSTS, true)) {
            continue;
        }
        $item = cp_classify_entry($entry);
        if ($item === null) {
            continue;
        }
        $normKey = rtrim($item['url'], '/');
        if (!isset($deduped[$normKey])) {
            $deduped[$normKey] = $item;
        }
    }

    return array_values($deduped);
}

/* ==========================================================================
   5. EKSTRAKTOR YOUTUBE (CAPTION/DESKRIPSI + BIO CHANNEL + KOMENTAR)
   ========================================================================== */
function cp_collect_comment_tokens(mixed $node, array &$bucket): void
{
    if (!is_array($node)) {
        return;
    }
    $sec = $node['sectionIdentifier'] ?? ($node['panelIdentifier'] ?? ($node['targetId'] ?? ''));
    if ($sec === 'comment-item-section' || $sec === 'engagement-panel-comments-section') {
        $ser = json_encode($node, JSON_UNESCAPED_SLASHES);
        if (is_string($ser) && preg_match_all('/"token"\s*:\s*"([^"]+)"/', $ser, $tm)) {
            foreach ($tm[1] as $tok) {
                if (!in_array($tok, $bucket, true)) {
                    $bucket[] = $tok;
                }
            }
        }
    }
    foreach ($node as $child) {
        if (is_array($child)) {
            cp_collect_comment_tokens($child, $bucket);
        }
    }
}

function cp_search_youtube(string $videoId): array
{
    $watchUrl = 'https://www.youtube.com/watch?v=' . rawurlencode($videoId) . '&hl=id';
    $watchRes = cp_http_multi(['w' => ['url' => $watchUrl, 'timeout' => 10.0]])['w'];

    if (!$watchRes['ok'] || $watchRes['text'] === '') {
        return [
            'ok' => false,
            'status' => 502,
            'code' => 'UPSTREAM_ERROR',
            'error' => 'Gagal menghubungi YouTube saat memeriksa video. Coba lagi sebentar lagi.',
        ];
    }

    $playerResp = cp_extract_balanced_json($watchRes['text'], 'var ytInitialPlayerResponse =')
        ?? cp_extract_balanced_json($watchRes['text'], 'ytInitialPlayerResponse =');
    $initialData = cp_extract_balanced_json($watchRes['text'], 'var ytInitialData =')
        ?? cp_extract_balanced_json($watchRes['text'], 'ytInitialData =');

    $playStatus = (string)($playerResp['playabilityStatus']['status'] ?? '');
    $details = $playerResp['videoDetails'] ?? null;

    if (!is_array($details) || empty($details['videoId']) || $playStatus === 'ERROR' || $playStatus === 'LOGIN_REQUIRED') {
        return [
            'ok' => false,
            'status' => 404,
            'code' => 'VIDEO_NOT_FOUND',
            'error' => 'Video YouTube tidak ditemukan, bersifat privat, atau sudah dihapus.',
        ];
    }

    $title = (string)($details['title'] ?? 'Video YouTube');
    $author = (string)($details['author'] ?? 'Kreator YouTube');
    $channelId = (string)($details['channelId'] ?? '');
    $description = (string)($details['shortDescription'] ?? '');
    $thumbs = $details['thumbnail']['thumbnails'] ?? [];
    $thumbnail = (is_array($thumbs) && !empty($thumbs))
        ? (string)($thumbs[count($thumbs) - 1]['url'] ?? '')
        : "https://i.ytimg.com/vi/{$videoId}/hqdefault.jpg";

    $candidates = cp_extract_raw_links($title . "\n" . $description, 'Caption', 'Deskripsi Video');
    $sourcesChecked = ['caption' => true, 'bio' => false, 'comments' => false];

    if (is_array($initialData)) {
        $dataStr = (string)json_encode($initialData, JSON_UNESCAPED_SLASHES);
        if (preg_match_all('#https?://www\.youtube\.com/redirect\?[^"\\\\]+event=video_description[^"\\\\]+#', $dataStr, $rm)) {
            foreach ($rm[0] as $redir) {
                $target = cp_unwrap_redirect($redir);
                if (cp_is_safe_public_url($target)) {
                    $candidates[] = [
                        'url' => $target,
                        'source' => 'Caption',
                        'sourceDetail' => 'Deskripsi Video',
                        'contextNorm' => cp_normalize_stylized($description),
                        'lineNorm' => '',
                        'customTitle' => '',
                        'itemNumber' => null,
                    ];
                }
            }
        }
    }

    $apiKey = '';
    if (preg_match('/"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/', $watchRes['text'], $km)) {
        $apiKey = $km[1];
    }
    $commentTokens = [];
    if (is_array($initialData)) {
        cp_collect_comment_tokens($initialData, $commentTokens);
    }

    $parallel = [];
    if ($channelId !== '') {
        $parallel['bio'] = [
            'url' => 'https://www.youtube.com/channel/' . rawurlencode($channelId) . '/about?hl=id',
            'timeout' => 6.5,
        ];
    }
    if ($apiKey !== '' && !empty($commentTokens)) {
        $parallel['comments'] = [
            'url' => 'https://www.youtube.com/youtubei/v1/next?key=' . rawurlencode($apiKey) . '&prettyPrint=false',
            'method' => 'POST',
            'headers' => ['Content-Type: application/json'],
            'body' => (string)json_encode([
                'context' => [
                    'client' => [
                        'clientName' => 'WEB',
                        'clientVersion' => '2.20241201.00.00',
                        'hl' => 'id',
                        'gl' => 'ID',
                    ],
                ],
                'continuation' => $commentTokens[0],
            ]),
            'timeout' => 7.5,
        ];
    }

    $subRes = cp_http_multi($parallel);

    if (!empty($subRes['bio']['ok']) && $subRes['bio']['text'] !== '') {
        $sourcesChecked['bio'] = true;
        $bioHtml = $subRes['bio']['text'];
        $metaDesc = '';
        if (preg_match('/<meta\s+name="description"\s+content="([^"]*)"/i', $bioHtml, $mm)) {
            $metaDesc = $mm[1];
        }
        $candidates = array_merge($candidates, cp_extract_raw_links($metaDesc, 'Bio', 'Bio Channel'));

        if (preg_match_all('/"channelExternalLinkViewModel"\s*:\s*\{[\s\S]{0,500}?"content"\s*:\s*"([^"]+)"[\s\S]{0,500}?"content"\s*:\s*"([^"]+)"/', $bioHtml, $lm, PREG_SET_ORDER)) {
            foreach ($lm as $m) {
                $a = cp_decode_entities($m[1]);
                $b = cp_decode_entities($m[2]);
                $linkPart = preg_match('/\.[a-z]{2,}/i', $b) ? $b : $a;
                $titlePart = $linkPart === $b ? $a : $b;
                $fullLink = preg_match('#^https?://#i', $linkPart) ? $linkPart : ('https://' . $linkPart);
                if (cp_is_safe_public_url($fullLink)) {
                    $candidates[] = [
                        'url' => cp_unwrap_redirect($fullLink),
                        'source' => 'Bio',
                        'sourceDetail' => 'Tautan Bio Channel',
                        'contextNorm' => cp_normalize_stylized($titlePart . ' ' . $metaDesc),
                        'lineNorm' => cp_normalize_stylized($titlePart),
                        'customTitle' => strlen($titlePart) <= 60 ? $titlePart : '',
                        'itemNumber' => null,
                    ];
                }
            }
        }
    }

    if (!empty($subRes['comments']['ok']) && $subRes['comments']['text'] !== '') {
        $sourcesChecked['comments'] = true;
        $cmText = $subRes['comments']['text'];
        $cmJson = json_decode($cmText, true);
        if (is_array($cmJson)) {
            $mutations = $cmJson['frameworkUpdates']['entityBatchUpdate']['mutations'] ?? [];
            $creatorComments = [];
            $viewerComments = [];
            if (is_array($mutations)) {
                foreach ($mutations as $mut) {
                    $cp = $mut['payload']['commentEntityPayload'] ?? null;
                    $content = $cp['properties']['content']['content'] ?? '';
                    if (!is_string($content) || $content === '') {
                        continue;
                    }
                    $isCreator = !empty($cp['author']['isCreator']);
                    $authorName = (string)($cp['author']['displayName'] ?? 'Komentar');
                    $row = [
                        'text' => $content,
                        'detail' => $isCreator ? "Komentar Kreator ({$authorName})" : "Komentar ({$authorName})",
                    ];
                    if ($isCreator) {
                        $creatorComments[] = $row;
                    } else {
                        $viewerComments[] = $row;
                    }
                }
            }
            foreach (array_merge($creatorComments, $viewerComments) as $c) {
                $candidates = array_merge($candidates, cp_extract_raw_links($c['text'], 'Komentar', $c['detail']));
            }
        }

        if (preg_match_all('#https?://www\.youtube\.com/redirect\?[^"\\\\]+event=comments[^"\\\\]+#', $cmText, $rm)) {
            foreach ($rm[0] as $redir) {
                $target = cp_unwrap_redirect($redir);
                if (cp_is_safe_public_url($target)) {
                    $candidates[] = [
                        'url' => $target,
                        'source' => 'Komentar',
                        'sourceDetail' => 'Komentar Video',
                        'contextNorm' => 'preset komentar',
                        'lineNorm' => '',
                        'customTitle' => '',
                        'itemNumber' => null,
                    ];
                }
            }
        }
    }

    $items = cp_process_candidates($candidates);

    return [
        'ok' => true,
        'platform' => 'YouTube',
        'video' => [
            'id' => $videoId,
            'url' => 'https://www.youtube.com/watch?v=' . $videoId,
            'title' => $title,
            'author' => $author,
            'thumbnail' => $thumbnail,
        ],
        'sourcesChecked' => $sourcesChecked,
        'items' => $items,
    ];
}

/* ==========================================================================
   6. EKSTRAKTOR TIKTOK (CAPTION + BIO PROFIL + KOMENTAR PUBLIK)
   ========================================================================== */
function cp_resolve_tiktok_canonical(string $initialUrl): array
{
    $current = $initialUrl;
    $videoId = '';
    $username = '';
    $ttHosts = ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vt.tiktok.com', 'vm.tiktok.com'];

    for ($hop = 0; $hop < 5; $hop++) {
        $p = parse_url($current);
        if (!is_array($p)) {
            break;
        }
        $shape = cp_inspect_tt_shape($p);
        if (!empty($shape['videoId'])) {
            $videoId = (string)$shape['videoId'];
        }
        if (!empty($shape['username'])) {
            $username = (string)$shape['username'];
        }
        if ($videoId !== '' && empty($shape['isShort'])) {
            break;
        }

        $res = cp_http_multi(['tt' => ['url' => $current, 'follow' => false, 'timeout' => 4.5]])['tt'];
        if ($res['status'] >= 300 && $res['status'] < 400 && $res['location'] !== '') {
            $next = cp_resolve_url_relative($current, $res['location']);
            $nh = strtolower((string)(parse_url($next, PHP_URL_HOST) ?? ''));
            if (!in_array($nh, $ttHosts, true)) {
                break;
            }
            $current = $next;
            continue;
        }
        break;
    }

    $fp = parse_url($current);
    if (is_array($fp)) {
        $shape = cp_inspect_tt_shape($fp);
        if (!empty($shape['videoId'])) {
            $videoId = (string)$shape['videoId'];
        }
        if (!empty($shape['username'])) {
            $username = (string)$shape['username'];
        }
    }

    return ['canonicalUrl' => $current, 'videoId' => $videoId, 'username' => $username];
}

function cp_parse_tt_rehydration(string $html): ?array
{
    if ($html === '') {
        return null;
    }
    if (preg_match('#<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)</script>#i', $html, $m)) {
        $j = json_decode($m[1], true);
        return is_array($j) ? $j : null;
    }
    return null;
}

function cp_search_tiktok(array $validated): array
{
    $resolved = cp_resolve_tiktok_canonical((string)$validated['url']);
    $videoId = $resolved['videoId'];
    if ($videoId === '') {
        return [
            'ok' => false,
            'status' => 404,
            'code' => 'VIDEO_NOT_FOUND',
            'error' => 'Link video TikTok tidak valid atau video sudah tidak tersedia.',
        ];
    }

    $username = $resolved['username'] !== '' ? $resolved['username'] : (string)($validated['username'] ?? '');
    $cleanVideoUrl = $username !== ''
        ? "https://www.tiktok.com/@{$username}/video/{$videoId}"
        : "https://www.tiktok.com/video/{$videoId}";

    $initRes = cp_http_multi([
        'oembed' => ['url' => 'https://www.tiktok.com/oembed?url=' . rawurlencode($cleanVideoUrl), 'timeout' => 6.0],
        'page' => ['url' => $cleanVideoUrl, 'timeout' => 7.0],
    ]);

    if ($initRes['oembed']['status'] === 400 || $initRes['oembed']['status'] === 404) {
        return [
            'ok' => false,
            'status' => 404,
            'code' => 'VIDEO_NOT_FOUND',
            'error' => 'Video TikTok tidak ditemukan, bersifat privat, atau sudah dihapus.',
        ];
    }

    $oembed = $initRes['oembed']['ok'] ? json_decode($initRes['oembed']['text'], true) : null;
    if (!is_array($oembed)) {
        $oembed = null;
    }

    if ($username === '' && !empty($oembed['author_url']) && preg_match('#tiktok\.com/@([^/?\#]+)#i', (string)$oembed['author_url'], $um)) {
        $username = $um[1];
    }

    $title = (string)($oembed['title'] ?? '');
    $author = (string)($oembed['author_name'] ?? ($username !== '' ? '@' . $username : 'Kreator TikTok'));
    $thumbnail = (string)($oembed['thumbnail_url'] ?? '');
    $bioSignature = '';
    $bioExternalLink = '';
    $wafLimited = false;

    $candidates = [];
    $sourcesChecked = ['caption' => false, 'bio' => false, 'comments' => false];

    $pageHtml = $initRes['page']['text'];
    $rehyd = cp_parse_tt_rehydration($pageHtml);
    if (is_array($rehyd)) {
        $item = $rehyd['__DEFAULT_SCOPE__']['webapp.video-detail']['itemInfo']['itemStruct'] ?? null;
        if (is_array($item)) {
            $title = (string)($item['desc'] ?? $title);
            $author = (string)($item['author']['nickname'] ?? ($item['author']['uniqueId'] ?? $author));
            $username = (string)($item['author']['uniqueId'] ?? $username);
            $thumbnail = (string)($item['video']['cover'] ?? $thumbnail);
            $bioSignature = (string)($item['author']['signature'] ?? '');
            $bioExternalLink = (string)($item['author']['bioLink']['link'] ?? '');
        }
    } elseif (str_contains($pageHtml, '_wafchallengeid')) {
        $wafLimited = true;
    }

    if ($title === '' && preg_match('#<meta[^>]+property=["\']og:description["\'][^>]+content=["\']([^"\']*)["\']#i', $pageHtml, $ogm)) {
        $title = cp_decode_entities($ogm[1]);
    }

    if ($title !== '') {
        $sourcesChecked['caption'] = true;
        $candidates = array_merge($candidates, cp_extract_raw_links($title, 'Caption', 'Caption TikTok'));
    }

    $subReqs = [
        'comments' => [
            'url' => 'https://www.tiktok.com/api/comment/list/?aid=1988&aweme_id=' . rawurlencode($videoId) . '&count=50&cursor=0',
            'headers' => ['Referer: ' . $cleanVideoUrl],
            'timeout' => 6.0,
        ],
    ];
    if ($username !== '' && $bioSignature === '' && $bioExternalLink === '') {
        $subReqs['prof'] = [
            'url' => 'https://www.tiktok.com/@' . rawurlencode($username),
            'timeout' => 5.5,
        ];
    }
    if ($username !== '' && empty($oembed['author_name'])) {
        $subReqs['prof_oe'] = [
            'url' => 'https://www.tiktok.com/oembed?url=' . rawurlencode('https://www.tiktok.com/@' . $username),
            'timeout' => 4.5,
        ];
    }

    $subRes = cp_http_multi($subReqs);

    if (!empty($subRes['prof_oe']['ok'])) {
        $poe = json_decode($subRes['prof_oe']['text'], true);
        if (is_array($poe) && !empty($poe['author_name']) && $author === 'Kreator TikTok') {
            $author = (string)$poe['author_name'];
        }
    }

    if (!empty($subRes['prof']['ok'])) {
        $profRehyd = cp_parse_tt_rehydration($subRes['prof']['text']);
        $u = $profRehyd['__DEFAULT_SCOPE__']['webapp.user-detail']['userInfo']['user'] ?? null;
        if (is_array($u)) {
            $bioSignature = (string)($u['signature'] ?: $bioSignature);
            $bioExternalLink = (string)($u['bioLink']['link'] ?? $bioExternalLink);
        }
    }

    if (!empty($subRes['comments']['ok']) && str_starts_with(trim($subRes['comments']['text']), '{')) {
        $cmJson = json_decode($subRes['comments']['text'], true);
        $list = is_array($cmJson['comments'] ?? null) ? $cmJson['comments'] : [];

        if (($cmJson['has_more'] ?? 0) === 1 && isset($cmJson['cursor']) && is_numeric($cmJson['cursor'])) {
            $cm2 = cp_http_multi([
                'c2' => [
                    'url' => 'https://www.tiktok.com/api/comment/list/?aid=1988&aweme_id=' . rawurlencode($videoId) . '&count=50&cursor=' . (int)$cmJson['cursor'],
                    'headers' => ['Referer: ' . $cleanVideoUrl],
                    'timeout' => 4.5,
                ],
            ])['c2'];
            if ($cm2['ok'] && str_starts_with(trim($cm2['text']), '{')) {
                $cmJson2 = json_decode($cm2['text'], true);
                if (is_array($cmJson2['comments'] ?? null)) {
                    $list = array_merge($list, $cmJson2['comments']);
                }
            }
        }

        if ($title === '') {
            foreach ($list as $c) {
                $sharedTitle = trim((string)($c['share_info']['title'] ?? ''));
                if ($sharedTitle !== '') {
                    $title = $sharedTitle;
                    $sourcesChecked['caption'] = true;
                    $candidates = array_merge(cp_extract_raw_links($title, 'Caption', 'Caption TikTok'), $candidates);
                    break;
                }
            }
        }

        foreach ($list as $c) {
            $labels = is_array($c['label_list'] ?? null) ? $c['label_list'] : [];
            $isCreatorBadge = false;
            foreach ($labels as $lbl) {
                if (($lbl['type'] ?? 0) === 1) {
                    $isCreatorBadge = true;
                    break;
                }
            }
            if ($isCreatorBadge && !empty($c['user'])) {
                if ($username === '' && !empty($c['user']['unique_id'])) {
                    $username = (string)$c['user']['unique_id'];
                }
                if ($author === 'Kreator TikTok') {
                    $author = (string)($c['user']['nickname'] ?? ('@' . ($c['user']['unique_id'] ?? '')));
                }
                break;
            }
        }

        if (!empty($list)) {
            $sourcesChecked['comments'] = true;
            usort($list, static function (array $a, array $b): int {
                $aCreator = false;
                foreach ((array)($a['label_list'] ?? []) as $l) {
                    if (($l['type'] ?? 0) === 1) {
                        $aCreator = true;
                    }
                }
                $bCreator = false;
                foreach ((array)($b['label_list'] ?? []) as $l) {
                    if (($l['type'] ?? 0) === 1) {
                        $bCreator = true;
                    }
                }
                $aPri = (!empty($a['author_pin']) ? 4 : 0) + ($aCreator ? 2 : 0);
                $bPri = (!empty($b['author_pin']) ? 4 : 0) + ($bCreator ? 2 : 0);
                return $bPri <=> $aPri;
            });

            foreach ($list as $c) {
                $cText = (string)($c['text'] ?? '');
                $cUser = (string)($c['user']['unique_id'] ?? ($c['user']['nickname'] ?? 'Komentar'));
                $hasCreatorLabel = false;
                foreach ((array)($c['label_list'] ?? []) as $l) {
                    if (($l['type'] ?? 0) === 1) {
                        $hasCreatorLabel = true;
                    }
                }
                $isPinned = !empty($c['author_pin']);
                $isCreator = $isPinned || $hasCreatorLabel || ($username !== '' && ($c['user']['unique_id'] ?? '') === $username);
                $detail = $isPinned
                    ? "Komentar Di-pin (@{$cUser})"
                    : ($isCreator ? "Komentar Kreator (@{$cUser})" : "Komentar (@{$cUser})");

                $candidates = array_merge($candidates, cp_extract_raw_links($cText, 'Komentar', $detail));

                if (is_array($c['reply_comment'] ?? null)) {
                    foreach ($c['reply_comment'] as $rep) {
                        $rUser = (string)($rep['user']['unique_id'] ?? ($rep['user']['nickname'] ?? 'Balasan'));
                        $candidates = array_merge(
                            $candidates,
                            cp_extract_raw_links((string)($rep['text'] ?? ''), 'Komentar', "Balasan Komentar (@{$rUser})")
                        );
                    }
                }
            }
        }
    }

    if ($bioSignature !== '' || $bioExternalLink !== '') {
        $sourcesChecked['bio'] = true;
        if ($bioSignature !== '') {
            $candidates = array_merge($candidates, cp_extract_raw_links($bioSignature, 'Bio', 'Bio Profil TikTok'));
        }
        if ($bioExternalLink !== '' && cp_is_safe_public_url($bioExternalLink)) {
            $candidates[] = [
                'url' => cp_unwrap_redirect($bioExternalLink),
                'source' => 'Bio',
                'sourceDetail' => 'Tautan Bio TikTok',
                'contextNorm' => cp_normalize_stylized($bioSignature . ' preset'),
                'lineNorm' => cp_normalize_stylized($bioSignature ?: 'preset bio'),
                'customTitle' => '',
                'itemNumber' => null,
            ];
        }
    }

    $items = cp_process_candidates($candidates);

    return [
        'ok' => true,
        'platform' => 'TikTok',
        'video' => [
            'id' => $videoId,
            'url' => $username !== '' ? "https://www.tiktok.com/@{$username}/video/{$videoId}" : $resolved['canonicalUrl'],
            'title' => $title !== '' ? $title : "Video TikTok #{$videoId}",
            'author' => $author,
            'thumbnail' => $thumbnail,
        ],
        'sourcesChecked' => $sourcesChecked,
        'wafLimited' => $wafLimited && empty($items),
        'items' => $items,
    ];
}

/* ==========================================================================
   7. ROUTER PERMINTAAN UTAMA
   ========================================================================== */
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$rawUrl = '';

if ($method === 'POST') {
    $rawBody = (string)file_get_contents('php://input');
    $decoded = json_decode($rawBody, true);
    if (is_array($decoded) && isset($decoded['url'])) {
        $rawUrl = (string)$decoded['url'];
    } elseif (isset($_POST['url'])) {
        $rawUrl = (string)$_POST['url'];
    }
} elseif ($method === 'GET') {
    if (!isset($_GET['url'])) {
        cp_send_json(200, ['ok' => true, 'service' => 'CariPreset PHP API', 'platforms' => ['YouTube', 'TikTok']]);
    }
    $rawUrl = (string)$_GET['url'];
} else {
    cp_send_json(405, ['ok' => false, 'code' => 'METHOD_NOT_ALLOWED', 'error' => 'Gunakan metode POST atau GET.']);
}

$checked = cp_validate_input_url($rawUrl);
if (isset($checked['error'])) {
    cp_send_json((int)($checked['status'] ?? 400), [
        'ok' => false,
        'code' => $checked['code'] ?? 'INVALID_URL',
        'error' => $checked['error'],
    ]);
}

try {
    $result = $checked['platform'] === 'YouTube'
        ? cp_search_youtube((string)$checked['videoId'])
        : cp_search_tiktok($checked);

    if (empty($result['ok'])) {
        cp_send_json((int)($result['status'] ?? 422), [
            'ok' => false,
            'code' => $result['code'] ?? 'SEARCH_FAILED',
            'error' => $result['error'] ?? 'Gagal memindai video.',
        ]);
    }

    cp_send_json(200, $result);
} catch (\Throwable $e) {
    cp_send_json(500, [
        'ok' => false,
        'code' => 'INTERNAL_ERROR',
        'error' => 'Terjadi kendala saat memindai video ini. Silakan coba kembali.',
    ]);
}
