$TTL 3D
@       IN      SOA   ns.example.com. admin.example.com. (
                2008111001
                8H
                2H
                4W
                1D)

@       IN      NS    ns.example.com.

@       IN      A     93.184.216.34
www     IN      A     93.184.216.34
mail    IN      A     93.184.216.36
ns      IN      A     10.8.0.23
