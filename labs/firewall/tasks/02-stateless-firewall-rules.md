Linux has a built-in firewall based on Netfilter, called `iptables`. Strictly, the kernel part of the firewall is called Xtables, and `iptables` is the user-space program that configures it, but `iptables` often means both. In this task you use it to set up a firewall on `router`.

### Background of iptables

The `iptables` firewall can change packets as well as filter them. To manage the rules for these purposes, it organises them as tables, chains and rules. A table says what its rules are for: rules for packet filtering go in the `filter` table, and rules that change packets go in the `nat` or `mangle` tables.

| Table | Chain | Functionality |
| --- | --- | --- |
| filter | `INPUT`, `FORWARD`, `OUTPUT` | Packet filtering |
| nat | `PREROUTING`, `INPUT`, `OUTPUT`, `POSTROUTING` | Modifying source or destination network addresses |
| mangle | `PREROUTING`, `INPUT`, `FORWARD`, `OUTPUT`, `POSTROUTING` | Packet content modification |

Each table contains several chains, and each chain corresponds to a Netfilter hook: it says where its rules are enforced. Rules on the `FORWARD` chain, for example, are enforced at the `NF_INET_FORWARD` hook, and rules on the `INPUT` chain at the `NF_INET_LOCAL_IN` hook ([Netfilter hooks](#concepts-netfilter-hooks) shows where each hook is). To set up a firewall, you add rules to these chains. To block all incoming telnet traffic, for example, you add a rule to the `INPUT` chain of the `filter` table. To redirect all incoming telnet traffic to a different port on a different host (port forwarding), you add a rule to the `PREROUTING` chain of the `nat` table, because the packets' destination must be changed.

The `iptables` command adds rules to the chains of each table. Its many command-line arguments make it look complicated, but its structure is simple. A typical command adds a rule to, or removes a rule from, one chain in one table. You give a table name (the default is `filter`), a chain name and an operation. Then you give the rule: a pattern matched against each packet that passes through. If a packet matches, an action is performed on it. The manual is [iptables(8)](https://man7.org/linux/man-pages/man8/iptables.8.html).

```
iptables -t <table> -<operation> <chain>  <rule>   -j <target>
         ---------- --------------------  -------  -----------
            Table          Chain           Rule      Action
```

Some commonly used commands:

```
// List all the rules in a table (without line number)
iptables -t nat -L -n

// List all the rules in a table (with line number)
iptables -t filter -L -n --line-numbers

// List the rules with their interfaces, and how many packets each one matched
iptables -L -n -v

// Delete rule No. 2 in the INPUT chain of the filter table
iptables -t filter -D INPUT 2

// Drop all the incoming packets that satisfy the <rule>
iptables -t filter -A INPUT <rule>  -j DROP
```

> **Note:** Only you add rules here, so `iptables -t nat -F` is safe: it clears the `nat` table. Do not flush the `raw` table (`iptables -t raw -F`): its one rule keeps connection tracking on, which Task 3.A needs.

> **Differs from SEED:** SEED warns that Docker adds many rules to the `nat` table, and that `iptables -t nat -F` is dangerous for that reason. Here nothing but you adds rules, so that warning does not apply. SEED's text puts a port forwarding rule in the `mangle` table's `INPUT` chain; a destination address is changed in the `nat` table.

### Task 2.A: Protecting the Router

Here you set rules that stop outside machines from reaching the router machine, except by ping.

1. Run these `iptables` commands in the `router` tab:

   ```console
   # iptables -A INPUT  -p icmp --icmp-type echo-request -j ACCEPT
   # iptables -A OUTPUT -p icmp --icmp-type echo-reply   -j ACCEPT
   # iptables -P OUTPUT DROP     <- Set default rule for OUTPUT
   # iptables -P INPUT  DROP     <- Set default rule for INPUT
   ```

2. From `10.9.0.5`, in the `hosta` tab, ping the router: `ping 10.9.0.11`. A ping that is blocked prints no replies. Ctrl+C stops `ping`.
3. Telnet into the router from the `hosta` tab: `telnet 10.9.0.11`. A telnet server runs on every machine, each with the account `seed`, password `dees`. A connection that is blocked stays at `Trying ...` until you press Ctrl+C. One that gets through asks for a login: to leave it, press Ctrl+], then type `quit`.

> **Questions:** Can you ping the router? Can you telnet into it? What is each of the four rules for?

**Cleanup.** Before you move on to the next task, restore the `filter` table to its original state with these commands, in the `router` tab. `-F` deletes the rules but keeps the policies, so each policy is set back too:

```console
# iptables -F
# iptables -P OUTPUT ACCEPT
# iptables -P INPUT  ACCEPT
# iptables -P FORWARD ACCEPT
```

> **Note:** When you have put rules in the `nat` table, clear it too, with `iptables -t nat -F`.

> **Differs from SEED:** SEED also says you can restore all the tables by restarting the container. Here there is no container to restart.

### Task 2.B: Protecting the Internal Network

Here you set firewall rules on the router to protect the internal network, `192.168.60.0/24`. You need the `FORWARD` chain for this.

In the `INPUT` and `OUTPUT` chains, the direction of a packet is clear: it is coming into the machine (`INPUT`) or going out of it (`OUTPUT`). The `FORWARD` chain is bi-directional: packets going into the internal network and packets going out to the external network all go through it. To specify the direction, add the interface options `-i xyz` (coming in from the interface `xyz`) and/or `-o xyz` (going out from the interface `xyz`). The internal and external networks are on different interfaces: run `ip addr` in the `router` tab to find their names.

Enforce these restrictions on the ICMP traffic:

- Outside hosts cannot ping internal hosts.
- Outside hosts can ping the router.
- Internal hosts can ping outside hosts.
- All other packets between the internal and external networks are blocked.

The `-p icmp` options give the match options for the ICMP protocol, and `iptables -p icmp -h` lists them all. This example drops ICMP echo requests:

```
iptables -A FORWARD -p icmp --icmp-type echo-request -j DROP
```

Test each restriction: in the `hosta` tab, `ping 192.168.60.5` and `ping 10.9.0.11`; in the `host1` tab, `ping 10.9.0.5`. When you are done with this task, clean the table, as in Task 2.A's cleanup, before you move on.

> **Questions:** Internal hosts can ping outside hosts, but outside hosts cannot ping internal hosts. How do your rules tell the two apart, with no record of which pings were sent?

### Task 2.C: Protecting Internal Servers

Here you protect the TCP servers inside the internal network (`192.168.60.0/24`). Your rules on the router must meet these objectives:

- All the internal hosts run a telnet server (listening on port `23`). Outside hosts can access only the telnet server on `192.168.60.5`, not those of the other internal hosts.
- Outside hosts cannot access other internal servers.
- Internal hosts can access all the internal servers.
- Internal hosts cannot access external servers.
- The connection tracking mechanism is not allowed in this task. A later task uses it.

The `-p tcp` options give the match options for the TCP protocol, and `iptables -p tcp -h` lists them all. This example accepts TCP packets that come in from the interface `eth0` with source port `5000`:

```
iptables -A FORWARD -i eth0 -p tcp --sport 5000  -j ACCEPT
```

Test your rules from both sides: `telnet 192.168.60.5` and `telnet 192.168.60.6` in the `hosta` tab, and `telnet 10.9.0.5` in the `host1` tab. When you are done with this task, and have pressed Check, clean the table, `FORWARD` policy included, before you move on: Task 3 starts with no rules.


> **Questions:** Without connection tracking, how do your rules let the replies of an allowed telnet connection through? What else could pass through the same rules?

> **Check:** Check tests Task 2.C. It tries telnet connections from `hosta` and `host1`, and a connection to a second server on `192.168.60.5`. Set your rules on `router` only: the other machines must keep no firewall rules, and their interfaces and routes must stay as they are. Leave your 2.C rules in place when you press Check.
