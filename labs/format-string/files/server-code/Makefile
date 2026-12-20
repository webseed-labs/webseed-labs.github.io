# WebSeed: -Wformat -Wformat-security make the warning SEED's handout shows
# (Debian's GCC does not turn it on by default).
FLAGS    = -z execstack -static -Wformat -Wformat-security
TARGET   = server format-64
 
L = 100

all: $(TARGET)

server: server.c
	gcc -static -o server server.c

format-64: format.c
	gcc -DBUF_SIZE=$(L) $(FLAGS) -o $@ format.c

clean:
	rm -f badfile $(TARGET)

# WebSeed: SEED copies the programs into ../fmt-containers for its containers.
# Here the servers run them from their own folders, so the script installs
# them there and restarts both servers (it needs root, hence sudo).
install:
	sudo bash /opt/seed/lab/lib/install-servers.sh "$(CURDIR)"
