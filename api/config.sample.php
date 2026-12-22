<?php
// Copy as config.php and enter the credentials of the MySQL/MariaDB
// database. config.php is not committed to the repository.
return [
    // e.g. 'mysql:host=localhost;dbname=slopball;charset=utf8mb4'
    'dsn' => 'mysql:host=localhost;dbname=DATENBANK;charset=utf8mb4',
    'user' => 'BENUTZER',
    'password' => 'PASSWORT',
    // any long string – IP addresses are only stored encrypted (hashed) with it
    'salt' => 'hier-eine-lange-zufaellige-zeichenkette-eintragen',
    // share of the minimum time that must really have passed (0.9 = 90 %)
    'min_time_factor' => 0.9,
    // at most this many new games per IP address and hour
    'runs_per_hour' => 30,
];
