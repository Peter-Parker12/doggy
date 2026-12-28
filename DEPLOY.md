# Deploying on a VPS (Docker + Cloudflare Tunnel)

One container serves everything on port **4029**: the web client, the `/health` check and the game WebSocket. The client connects back to whatever host it was loaded from, so no URL needs configuring.

## 1. Run the container

```bash
git clone <your repo> doggy && cd doggy
docker compose up -d --build
curl localhost:4029/health        # {"ok":true,"protocol":1}
docker compose logs -f doggy
```

The compose file publishes `127.0.0.1:4029:4029`, so only the VPS itself (and cloudflared) can reach it. To test directly from outside before the tunnel is set up, temporarily change it to `"4029:4029"`.

Without compose:

```bash
docker build -t doggy .
docker run -d --name doggy --restart unless-stopped -p 127.0.0.1:4029:4029 doggy
```

## 2. Cloudflare Tunnel

Point the public hostname at the container. WebSockets work through tunnels with no extra setting.

Dashboard (Zero Trust → Networks → Tunnels → your tunnel → Public Hostname):
- Hostname: `dog.yourdomain.com`
- Service: `HTTP` → `localhost:4029`

Or `config.yml`:

```yaml
ingress:
  - hostname: dog.yourdomain.com
    service: http://localhost:4029
  - service: http_status:404
```

If cloudflared itself runs as a container, put it on the same Docker network and use `http://doggy:4029` as the service.

## 3. Operating notes

- **Update:** `git pull && docker compose up -d --build`. Connected players are disconnected during the restart (state is in memory until the database work lands).
- **Health:** the image has a built-in healthcheck on `/health`. `docker ps` shows `healthy`.
- **Scaling:** one container is one process. Region rooms live in memory, so don't run multiple replicas behind the tunnel until Redis presence and sticky routing exist (BE-10).
- **Security:** the server is the only authority on movement and state. Chat is not implemented. Guest names are sanitized. Put Cloudflare WAF or rate limiting on the hostname if the URL becomes public.

## Accounts, saved progress and the reset email

Players can sign up with an email and password; their progress is stored on the server in one SQLite file.

1. `cp .env.example .env` and fill in `PUBLIC_URL` and the `SMTP_*` lines (the account that sends the password-reset email). `.env` is not committed. `docker compose up -d --build` passes it to the container.
2. The database lives in the Docker volume `doggy-data` (mounted at `/data`). **It survives redeploys.** `docker compose down -v` deletes it, so do not use `-v`.
3. Back it up: copy `doggy.sqlite` out of the volume now and then, for example `docker run --rm -v doggy_doggy-data:/data -v "$PWD":/backup alpine cp /data/doggy.sqlite /backup/doggy-backup.sqlite` (the volume is called `<project folder>_doggy-data`; check `docker volume ls`).
4. Without `SMTP_HOST` the reset link is only written to the server log (`docker compose logs doggy`).
