<?php
/**
 * Contact form configuration.
 * Update the recipient address and sender domain before going live.
 */

return [
    // Where enquiries are delivered.
    'recipient' => 'biourja.ops@biourja.com',

    // Envelope sender. Use an address on the hosted domain to satisfy SPF/DKIM.
    'from' => 'no-reply@westplainsagro.in',
    'from_name' => 'Westplains Agro Website',

    // Reply-To is set to the enquirer's address automatically.

    // Fallback log for environments where mail() is unavailable.
    'log_file' => __DIR__ . '/storage/enquiries.log',

    // Basic abuse protection.
    'rate_limit' => 5,
    'rate_window' => 600,

    // Where the browser is sent after a successful submission.
    'redirect' => '/thank-you/',
];
