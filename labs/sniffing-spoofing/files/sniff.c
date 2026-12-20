// From SEED's Task 2.1: a sniffer with libpcap.
// Compile it with: gcc -o sniff sniff.c -lpcap
// WebSeed: the headers and the interface name are the only changes.
#include <pcap.h>
#include <stdio.h>
#include <stdlib.h>

/* This function will be invoked by pcap for each captured packet.
   We can process each packet inside the function.
 */
void got_packet(u_char *args, const struct pcap_pkthdr *header,
        const u_char *packet)
{
   printf("Got a packet\n");
}

int main()
{
  pcap_t *handle;
  char errbuf[PCAP_ERRBUF_SIZE];
  struct bpf_program fp;
  char filter_exp[] = "icmp";
  bpf_u_int32 net = 0;  // WebSeed: set to 0, as SEED's sample leaves it unset

  // Step 1: Open live pcap session on NIC with name seednet.
  //         WebSeed: SEED has eth3 here, to be changed to the br-<id>
  //         interface; in this lab the interface is seednet.
  handle = pcap_open_live("seednet", BUFSIZ, 1, 1000, errbuf);

  // Step 2: Compile filter_exp into BPF pseudo-code
  pcap_compile(handle, &fp, filter_exp, 0, net);
  if (pcap_setfilter(handle, &fp) !=0) {
      pcap_perror(handle, "Error:");
      exit(EXIT_FAILURE);
  }

  // Step 3: Capture packets
  pcap_loop(handle, -1, got_packet, NULL);

  pcap_close(handle);   //Close the handle
  return 0;
}
