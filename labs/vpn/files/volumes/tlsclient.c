// WebSeed: a sample for Task 3, not SEED's program of the same name.
// A TLS client: it connects to tlsserver, sends one message, and prints the answer. Run it as ./tlsclient IP-ADDRESS
// It accepts any certificate, so it does not know which server it talks to. Task 4 changes that.
#include <arpa/inet.h>
#include <openssl/err.h>
#include <openssl/ssl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#define PORT 4433

void die(const char *what)
{
    perror(what);
    exit(1);
}

void ssl_die(const char *what)
{
    fprintf(stderr, "%s failed\n", what);
    ERR_print_errors_fp(stderr);  // OpenSSL's own errors say why
    exit(1);
}


int main(int argc, char *argv[])
{
    if (argc != 2) {
        fprintf(stderr, "Usage: %s IP-ADDRESS\n", argv[0]);
        return 1;
    }

    // 1. The settings for the TLS session.
    SSL_CTX *ctx = SSL_CTX_new(TLS_client_method());

    // 2. An ordinary TCP connection.
    struct sockaddr_in addr = { .sin_family = AF_INET, .sin_port = htons(PORT) };
    if (inet_pton(AF_INET, argv[1], &addr.sin_addr) != 1) {
        fprintf(stderr, "%s is not an IP address\n", argv[1]);
        return 1;
    }

    int sockfd = socket(AF_INET, SOCK_STREAM, 0);
    if (connect(sockfd, (struct sockaddr *)&addr, sizeof(addr)) < 0) die("connect");

    // 3. A TLS session on that TCP connection. SSL_connect does the client's side of the handshake.
    SSL *ssl = SSL_new(ctx);
    SSL_set_fd(ssl, sockfd);
    if (SSL_connect(ssl) != 1) ssl_die("SSL_connect");
    printf("Connected with %s\n", SSL_get_cipher(ssl));

    // 4. From here on, SSL_read and SSL_write take the place of read and write.
    char buf[2000];
    SSL_write(ssl, "Hello", strlen("Hello"));
    int n = SSL_read(ssl, buf, sizeof(buf));
    if (n > 0) printf("Received: %.*s\n", n, buf);

    SSL_shutdown(ssl);
    SSL_free(ssl);
    close(sockfd);
    return 0;
}
