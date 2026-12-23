Linux has a built-in firewall, also based on Netfilter, called `iptables`. Technically, the kernel part of the firewall is called Xtables, while `iptables` is the user-space program that configures it, but `iptables` often refers to both. In this task you use it to set up a firewall.

### Background of iptables

The `iptables` firewall is designed not only to filter packets, but also to make changes to packets. To help manage these rules for different purposes, it organises them as tables, chains and rules. Each table specifies the main purpose of its rules: rules for packet filtering go in the `filter` table, and rules that change packets go in the `nat` or `mangle` tables.

| Table | Chain | Functionality |
| --- | --- | --- |
| filter | `INPUT`, `FORWARD`, `OUTPUT` | Packet filtering |
| nat | `PREROUTING`, `INPUT`, `OUTPUT`, `POSTROUTING` | Modifying source or destination network addresses |
| mangle | `PREROUTING`, `INPUT`, `FORWARD`, `OUTPUT`, `POSTROUTING` | Packet content modification |

Each table contains several chains, and each chain corresponds to a Netfilter hook. A chain says where its rules are enforced. For example, rules on the `FORWARD` chain are enforced at the `NF_INET_FORWARD` hook, and rules on the `INPUT` chain at the `NF_INET_LOCAL_IN` hook. When you set up a firewall, you add rules to these chains. For example, to block all incoming telnet traffic, you add a rule to the `INPUT` chain of the `filter` table. To redirect all incoming telnet traffic to a different port on a different host (port forwarding), you can add a rule to the `INPUT` chain of the `mangle` table, because the packets must be changed.

To add rules to the chains in each table, you use the `iptables` command. Its many command-line arguments make it look complicated, but its structure is simple. In a typical command you add a rule to, or remove a rule from, one chain in one table. You give a table name (the default is `filter`), a chain name and an operation. Then you give the rule, which is a pattern that is matched with each packet that passes through. If a packet matches, an action is performed on it. You can find the manual with `man iptables`.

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

// Delete rule No. 2 in the INPUT chain of the filter table
iptables -t filter -D INPUT 2

// Drop all the incoming packets that satisfy the <rule>
iptables -t filter -A INPUT <rule>  -j DROP
```

> **Note:** Only you add rules here, so `iptables -t nat -F` is safe: it clears the `nat` table. Do not flush the `raw` table (`iptables -t raw -F`): its one rule keeps connection tracking on, which Task 3.A needs.

> **Differs from SEED:** SEED warns that Docker adds many rules to the `nat` table, and that `iptables -t nat -F` is dangerous for that reason. Here nothing but you adds rules, so that warning does not apply.

### Task 2.A: Protecting the Router

In this task, you set up rules to prevent outside machines from accessing the router machine, except ping. Run the following `iptables` commands in `router`, and then try to access it from `10.9.0.5` (the `hosta` tab).

1. Can you ping the router?
2. Can you telnet into the router? A telnet server is running on all the machines, and an account called `seed` exists on them, with the password `dees`.

Report your observation and explain the purpose of each rule.

```
iptables -A INPUT  -p icmp --icmp-type echo-request -j ACCEPT
iptables -A OUTPUT -p icmp --icmp-type echo-reply   -j ACCEPT
iptables -P OUTPUT DROP     <- Set default rule for OUTPUT
iptables -P INPUT  DROP     <- Set default rule for INPUT
```

**Cleanup.** Before moving on to the next task, restore the `filter` table to its original state by running the following commands:

```
iptables -F
iptables -P OUTPUT ACCEPT
iptables -P INPUT  ACCEPT
```

> **Note:** When you have put rules in the `nat` table, clear it too, with `iptables -t nat -F`.

> **Differs from SEED:** SEED also says you can restore all the tables by restarting the container. Here there is no container to restart.

### Task 2.B: Protecting the Internal Network

In this task, you set up firewall rules on the router to protect the internal network `192.168.60.0/24`. You need the `FORWARD` chain for this.

The directions of packets in the `INPUT` and `OUTPUT` chains are clear: packets are either coming into the machine (`INPUT`) or going out of it (`OUTPUT`). This is not true for the `FORWARD` chain, because it is bi-directional: packets going into the internal network and packets going out to the external network all go through this chain. To specify the direction, add the interface options `-i xyz` (coming in from the interface `xyz`) and/or `-o xyz` (going out from the interface `xyz`). The interfaces for the internal and external networks are different. You can find out the interface names with the `ip addr` command.

You need to enforce the following restrictions on the ICMP traffic:

1. Outside hosts cannot ping internal hosts.
2. Outside hosts can ping the router.
3. Internal hosts can ping outside hosts.
4. All other packets between the internal and external networks should be blocked.

Use the `-p icmp` options to specify the match options related to the ICMP protocol. You can run `iptables -p icmp -h` to find out all the ICMP match options. The following example drops the ICMP echo request.

```
iptables -A FORWARD -p icmp --icmp-type echo-request -j DROP
```

In your lab report, include your rules and screenshots to demonstrate that your firewall works as expected. When you are done with this task, clean the table before moving on to the next task.

### Task 2.C: Protecting Internal Servers

In this task, you protect the TCP servers inside the internal network (`192.168.60.0/24`). You need to achieve the following objectives:

1. All the internal hosts run a telnet server (listening on port `23`). Outside hosts can only access the telnet server on `192.168.60.5`, not the other internal hosts.
2. Outside hosts cannot access other internal servers.
3. Internal hosts can access all the internal servers.
4. Internal hosts cannot access external servers.
5. In this task, the connection tracking mechanism is not allowed. It is used in a later task.

Use the `-p tcp` options to specify the match options related to the TCP protocol. You can run `iptables -p tcp -h` to find out all the TCP match options. The following example allows the TCP packets coming from the interface `eth0` if their source port is `5000`.

```
iptables -A FORWARD -i eth0 -p tcp --sport 5000  -j ACCEPT
```

When you are done with this task, clean the table before moving on to the next task.

> **Check:** Check tests Task 2.C. It tries telnet connections from `hosta` and `host1`, and a connection to a second server on `192.168.60.5`. Set your rules on `router` only: the other machines must keep no firewall rules, and their interfaces and routes must stay as they are. Leave your 2.C rules in place when you press Check.
