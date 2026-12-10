<?php
/*
 * AUTHOR : NANDHAKUMAR S V
 * DATE : 10/12/2026
 * DESCRIPTION : Persist Daily Report + Mapping Required API request/response JSON
 *               under storage/logs/daily_reports/YYYY-MM-DD/
 */
class DailyReportJsonLogger
{
    /**
     * @param array<string,mixed> $payload
     * @return array{ok:bool,path:?string,error:?string}
     */
    public static function write(string $kind, array $payload): array
    {
        $kind = preg_replace('/[^a-z0-9_\-]+/i', '_', strtolower(trim($kind))) ?: 'report';
        try {
            $root = function_exists('base_path')
                ? base_path('storage/logs/daily_reports')
                : (dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'logs' . DIRECTORY_SEPARATOR . 'daily_reports');
            $day = (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('Y-m-d');
            $dir = rtrim($root, '/\\') . DIRECTORY_SEPARATOR . $day;
            if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
                return ['ok' => false, 'path' => null, 'error' => 'Cannot create log dir: ' . $dir];
            }

            $stamp = (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('His');
            $file = $dir . DIRECTORY_SEPARATOR . $kind . '_' . $stamp . '.json';
            $body = [
                'kind' => $kind,
                'logged_at' => (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('c'),
                'timezone' => 'Asia/Kolkata',
                'host' => (string) ($_SERVER['HTTP_HOST'] ?? php_uname('n')),
                'data' => $payload,
            ];
            $json = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
            if ($json === false) {
                return ['ok' => false, 'path' => null, 'error' => 'json_encode failed'];
            }
            $written = @file_put_contents($file, $json . PHP_EOL, LOCK_EX);
            if ($written === false) {
                return ['ok' => false, 'path' => null, 'error' => 'file_put_contents failed: ' . $file];
            }
            // Also keep a stable "latest" pointer for the day
            @file_put_contents(
                $dir . DIRECTORY_SEPARATOR . $kind . '_latest.json',
                $json . PHP_EOL,
                LOCK_EX
            );
            return ['ok' => true, 'path' => $file, 'error' => null];
        } catch (Throwable $e) {
            return ['ok' => false, 'path' => null, 'error' => $e->getMessage()];
        }
    }
}
