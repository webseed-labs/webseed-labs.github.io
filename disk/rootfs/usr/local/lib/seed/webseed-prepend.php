<?php
// WebSeed: PHP 8.1 made mysqli throw on errors; SEED's code was written for
// PHP 7, where it returned false and set the error text. Prepended to every
// PHP page Apache serves (seed_apache_php).
mysqli_report(MYSQLI_REPORT_OFF);
