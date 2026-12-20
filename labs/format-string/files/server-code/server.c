#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <string.h>
#include <time.h>
#include <sys/socket.h>
#include <netinet/ip.h>
#include <arpa/inet.h>
#include <signal.h>
#include <sys/wait.h>
#include <errno.h>
#include <fcntl.h>

#define PROGRAM "format"
#define PORT    9090

int socket_bind(int port);
int server_accept(int listen_fd, struct sockaddr_in *client);
char **generate_random_env();

/* WebSeed: SEED runs the server in a container whose console shows when the
 * format program crashes. Here the server logs how each child ended instead
 * ("Child 123 ended: killed by signal 11 (Segmentation fault) [format]"; the
 * name in brackets is the program the child was running when it ended). It
 * replaces SEED's signal(SIGCHLD, SIG_IGN).
 * It also appends one line per child to the events file (SEED_EVENTS, root
 * only): "pid how name", how being "exit N" or "signal N". Input sent to the
 * server cannot write to that file, which the Checks read. */
static int events_fd = -1;

static void child_ended(int sig)
{
    int status, n, m, saved = errno;
    pid_t pid;
    siginfo_t info;
    char comm[32], line[300], ev[160];

    while (1) {
        /* Look at the child first (WNOWAIT): once it is reaped, so is
         * /proc/PID. The name is that of the program it was running. */
        memset(&info, 0, sizeof(info));
        if (waitid(P_ALL, 0, &info, WEXITED | WNOHANG | WNOWAIT) < 0 || info.si_pid == 0)
            break;
        pid = info.si_pid;
        strcpy(comm, "?");
        snprintf(line, sizeof(line), "/proc/%d/comm", (int) pid);
        int fd = open(line, O_RDONLY);
        if (fd >= 0) {
            ssize_t r = read(fd, comm, sizeof(comm) - 1);
            close(fd);
            comm[r > 0 ? r : 0] = 0;
            if (r > 0 && comm[r - 1] == 10)
                comm[r - 1] = 0;
            for (char *p = comm; *p; p++)
                if (*p <= 32)
                    *p = 95;
            if (comm[0] == 0)
                strcpy(comm, "?");
        }
        if (waitpid(pid, &status, 0) < 0)
            break;
        if (WIFSIGNALED(status)) {
            n = snprintf(line, sizeof(line), "Child %d ended: killed by signal %d (%s) [%s]\n",
                         (int) pid, WTERMSIG(status), strsignal(WTERMSIG(status)), comm);
            m = snprintf(ev, sizeof(ev), "%d signal %d %s\n", (int) pid, WTERMSIG(status), comm);
        } else {
            n = snprintf(line, sizeof(line), "Child %d ended: exited with status %d [%s]\n",
                         (int) pid, WEXITSTATUS(status), comm);
            m = snprintf(ev, sizeof(ev), "%d exit %d %s\n", (int) pid, WEXITSTATUS(status), comm);
        }
        if (events_fd >= 0 && write(events_fd, ev, m) < 0)
            ;
        if (write(STDOUT_FILENO, line, n) < 0)
            break;
    }
    errno = saved;
}

void main()
{
    int listen_fd;
    struct sockaddr_in  client;

    /* WebSeed: the output goes to a log file, not a terminal, so print each
     * line as it is written. */
    setvbuf(stdout, NULL, _IOLBF, 0);

    // Generate a random number
    srand (time(NULL));
    int random_n = rand()%2000; 
    /* WebSeed: setup.sh passes the length it chose the first time, so the
     * addresses a student sees stay the same across restarts, as in SEED's
     * long-running containers. */
    if (getenv("SEED_RANDOM_N"))
        random_n = atoi(getenv("SEED_RANDOM_N"));
   
    /* WebSeed: the events file (root only; O_CLOEXEC keeps it from the
     * programs the children run). */
    if (getenv("SEED_EVENTS"))
        events_fd = open(getenv("SEED_EVENTS"), O_WRONLY | O_APPEND | O_CREAT | O_CLOEXEC, 0600);

    // handle signal from child processes
    /* WebSeed: child_ended() reaps them and logs how they ended. */
    struct sigaction sa;
    memset(&sa, 0, sizeof(sa));
    sa.sa_handler = child_ended;
    sa.sa_flags = SA_RESTART | SA_NOCLDSTOP;
    sigaction(SIGCHLD, &sa, NULL);

    listen_fd = socket_bind(PORT);
    while (1){
	int socket_fd = server_accept(listen_fd, &client);

        if (socket_fd < 0) {
	    perror("Accept failed");
            exit(EXIT_FAILURE);
        }

	int pid = fork();
        if (pid == 0) {
            // Redirect STDIN to this connection, so it can take input from user
            dup2(socket_fd, STDIN_FILENO);

	    /* Uncomment the following if we want to send the output back to user.
	     * This is useful for remote attacks. 
            int output_fd = socket(AF_INET, SOCK_STREAM, 0);
            client.sin_port = htons(9091);
	    if (!connect(output_fd, (struct sockaddr *)&client, sizeof(struct sockaddr_in))){
               // If the connection is made, redirect the STDOUT to this connection
               dup2(output_fd, STDOUT_FILENO);
	    }
	    */ 

	    // Invoke the program 
	    fprintf(stderr, "Starting %s\n", PROGRAM);
            //execl(PROGRAM, PROGRAM, (char *)NULL);
	    // Using the following to pass an empty environment variable array
            //execle(PROGRAM, PROGRAM, (char *)NULL, NULL);
	    
	    // Using the following to pass a randomly generated environment varraible array.
	    // This is useful to slight randomize the stack's starting point.
            execle(PROGRAM, PROGRAM, (char *)NULL, generate_random_env(random_n));
        }
        else {
            close(socket_fd);
	}
    } 

    close(listen_fd);
}


int socket_bind(int port)
{
    int listen_fd;
    int opt = 1;
    struct sockaddr_in server;

    if ((listen_fd = socket(AF_INET, SOCK_STREAM, 0)) == 0)
    {
        perror("socket failed");
        exit(EXIT_FAILURE);
    }

    if (setsockopt(listen_fd, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt)))
    {
        perror("setsockopt failed");
        exit(EXIT_FAILURE);
    }

    memset((char *) &server, 0, sizeof(server));
    server.sin_family = AF_INET;
    server.sin_addr.s_addr = htonl(INADDR_ANY);
    server.sin_port = htons(port);

    if (bind(listen_fd, (struct sockaddr *) &server, sizeof(server)) < 0)
    {
        perror("bind failed");
        exit(EXIT_FAILURE);
    }

    if (listen(listen_fd, 3) < 0)
    {
        perror("listen failed");
        exit(EXIT_FAILURE);
    }

    return listen_fd;
}

int server_accept(int listen_fd, struct sockaddr_in *client)
{
    int c = sizeof(struct sockaddr_in);

    int socket_fd = accept(listen_fd, (struct sockaddr *)client, (socklen_t *)&c);
    char *ipAddr = inet_ntoa(client->sin_addr);
    printf("Got a connection from %s\n", ipAddr);
    return socket_fd;
}

// Generate environment variables. The length of the environment affects 
// the stack location. This is used to add some randomness to the lab.
char **generate_random_env(int length)
{
    const char *name = "randomstring=";
    char **env;

    env = malloc(2*sizeof(char *));

    env[0] = (char *) malloc((length + strlen(name))*sizeof(char));
    strcpy(env[0], name);
    memset(env[0] + strlen(name), 'A', length -1);
    env[0][length + strlen(name) - 1] = 0;
    env[1] = 0;
    return env;
}

