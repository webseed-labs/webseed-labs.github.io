#!/bin/bash
# Task 6: the VM resolves www.example.edu through the local DNS server, with no @ in the dig command.
. /opt/seed/lab/lib/dns.sh
verify_hosts
check_chain www.example.edu edu example.edu
check_resolver www.example.edu edu example.edu
check_vm_resolver www.example.edu example.edu
