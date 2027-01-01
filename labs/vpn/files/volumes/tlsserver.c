// WebSeed: a sample for Task 3, not SEED's program of the same name.
// A TLS server on TCP port 4433. It sends back the first message of each client, one client at a time.
// It needs a certificate, server.crt, and its private key, server.key, in the current folder (Task 3 says how to make them).
#include <arpa/inet.h>
#include <openssl/err.h>
#include <openssl/ssl.h>
#include <stdio.h>
#include <stdlib.h>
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


int main(void)
{
    // 1. The settings for all TLS sessions: the server's certificate and private key.
    SSL_CTX *ctx = SSL_CTX_new(TLS_server_method());
    if (SSL_CTX_use_certificate_file(ctx, "server.crt", SSL_FILETYPE_PEM) != 1) ssl_die("Reading server.crt");
    if (SSL_CTX_use_PrivateKey_file(ctx, "server.key", SSL_FILETYPE_PEM) != 1) ssl_die("Reading server.key");


    // 2. An ordinary TCP server.
    struct sockaddr_in addr = { .sin_family = AF_INET, .sin_port = htons(PORT), .sin_addr.s_addr = INADDR_ANY };
    int listenfd = socket(AF_INET, SOCK_STREAM, 0), on = 1;
    setsockopt(listenfd, SOL_SOCKET, SO_REUSEADDR, &on, sizeof(on));
    if (bind(listenfd, (struct sockaddr *)&addr, sizeof(addr)) < 0) die("bind");
    if (listen(listenfd, 5) < 0) die("listen");

    while (1) {
        int sockfd = accept(listenfd, NULL, NULL);
        if (sockfd < 0) die("accept");

        // 3. A TLS session on that TCP connection. SSL_accept does the server's side of the handshake.
        SSL *ssl = SSL_new(ctx);
        SSL_set_fd(ssl, sockfd);
        if (SSL_accept(ssl) == 1) {
            // 4. From here on, SSL_read and SSL_write take the place of read and write.
            char buf[2000];
            int n = SSL_read(ssl, buf, sizeof(buf));
            if (n > 0) {
                printf("Received: %.*s\n", n, buf);
                SSL_write(ssl, buf, n);
            }
            SSL_shutdown(ssl);
        } else {
            ERR_print_errors_fp(stderr);
        }
        SSL_free(ssl);
        close(sockfd);
    }
}
