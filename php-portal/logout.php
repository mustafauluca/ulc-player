<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    ulc_verify_csrf();
    ulc_logout_user();
}

header('Location: index.php');
exit;
