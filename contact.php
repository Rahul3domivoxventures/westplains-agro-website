<?php
/**
 * Westplains Agro — contact form endpoint.
 * Accepts POST only, validates input, sends mail and logs a fallback copy.
 */

declare(strict_types=1);

$config = require __DIR__ . '/contact-config.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(bool $ok, string $message, int $status = 200, ?string $redirect = null): void
{
    http_response_code($status);
    $payload = ['ok' => $ok, 'message' => $message];
    if ($redirect !== null) {
        $payload['redirect'] = $redirect;
    }
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function clean(string $value, int $max = 500): string
{
    $value = trim($value);
    $value = str_replace(["\r", "\n", "%0a", "%0d"], ' ', $value);
    $value = strip_tags($value);
    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $max);
    }
    return substr($value, 0, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(false, 'This endpoint accepts POST requests only.', 405);
}

// Honeypot: a real browser leaves this empty.
if (!empty($_POST['website'] ?? '')) {
    respond(true, 'Thank you. Your enquiry has been received.', 200, $config['redirect']);
}

// Simple session-based rate limit.
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    @session_start();
}

$now = time();
$attempts = $_SESSION['contact_attempts'] ?? [];
$attempts = array_values(array_filter($attempts, static function ($ts) use ($now, $config): bool {
    return is_int($ts) && ($now - $ts) < (int) $config['rate_window'];
}));

if (count($attempts) >= (int) $config['rate_limit']) {
    respond(false, 'Too many enquiries from this connection. Please wait a few minutes or email us directly.', 429);
}

$attempts[] = $now;
$_SESSION['contact_attempts'] = $attempts;

$name = clean((string) ($_POST['name'] ?? ''), 120);
$company = clean((string) ($_POST['company'] ?? ''), 160);
$email = clean((string) ($_POST['email'] ?? ''), 160);
$phone = clean((string) ($_POST['phone'] ?? ''), 40);
$country = clean((string) ($_POST['country'] ?? ''), 80);
$interest = clean((string) ($_POST['interest'] ?? ''), 40);
$product = clean((string) ($_POST['product'] ?? ''), 200);
$message = trim(strip_tags((string) ($_POST['message'] ?? '')));
$consent = (string) ($_POST['consent'] ?? '');

$allowed_interests = [
    'agri-buy' => 'Agri commodities — buying',
    'agri-sell' => 'Agri commodities — supplying',
    'export' => 'Export or logistics partnership',
    'digital' => 'Westplains Digital — YouTube growth',
    'other' => 'Other',
];

if ($name === '' || $email === '' || $message === '' || $consent !== 'yes') {
    respond(false, 'Please complete your name, email, message and consent before sending.', 422);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(false, 'Please enter a valid email address.', 422);
}

if (!isset($allowed_interests[$interest])) {
    respond(false, 'Please select the type of enquiry.', 422);
}

if (function_exists('mb_strlen') ? mb_strlen($message) > 4000 : strlen($message) > 4000) {
    respond(false, 'Your message is too long. Please keep it under 4,000 characters.', 422);
}

$subject = 'Website enquiry: ' . $allowed_interests[$interest] . ($company !== '' ? ' — ' . $company : '');

$lines = [
    'New enquiry from the Westplains Agro website',
    '---------------------------------------------',
    'Name:     ' . $name,
    'Company:  ' . ($company !== '' ? $company : '—'),
    'Email:    ' . $email,
    'Phone:    ' . ($phone !== '' ? $phone : '—'),
    'Country:  ' . ($country !== '' ? $country : '—'),
    'Interest: ' . $allowed_interests[$interest],
    'Product:  ' . ($product !== '' ? $product : '—'),
    '',
    'Message:',
    $message,
    '',
    '---------------------------------------------',
    'Submitted: ' . gmdate('Y-m-d H:i:s') . ' UTC',
    'IP:        ' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'),
    'Page:      ' . ($_SERVER['HTTP_REFERER'] ?? 'direct'),
];

$body = implode("\n", $lines);

$safe_name = preg_replace('/[^A-Za-z0-9 .\'\-]/', '', $name) ?? 'Website visitor';
$headers = [
    'From: ' . $config['from_name'] . ' <' . $config['from'] . '>',
    'Reply-To: ' . $safe_name . ' <' . $email . '>',
    'Content-Type: text/plain; charset=UTF-8',
    'X-Mailer: PHP/' . phpversion(),
];

$sent = @mail(
    $config['recipient'],
    '=?UTF-8?B?' . base64_encode($subject) . '?=',
    $body,
    implode("\r\n", $headers)
);

// Always keep a local copy so no enquiry is lost if mail delivery fails.
$logged = false;
$log_file = $config['log_file'];
$log_dir = dirname($log_file);
if (is_dir($log_dir) && is_writable($log_dir)) {
    $logged = @file_put_contents(
        $log_file,
        "\n===== " . gmdate('c') . " =====\n" . $body . "\n",
        FILE_APPEND | LOCK_EX
    ) !== false;
}

if (!$sent && !$logged) {
    error_log('Westplains contact form: mail and log both failed for ' . $email);
    respond(false, 'We could not send your enquiry right now. Please email biourja.ops@biourja.com directly.', 500);
}

respond(
    true,
    'Thank you. Your enquiry has been received and our team will respond within two working days.',
    200,
    $config['redirect']
);
