# Deploying Ledge on Oracle Cloud (Always Free, Ampere A1)

This guide moves Ledge from a laptop or home server to a small computer in Oracle's cloud. It costs nothing if you stay inside Oracle's Always Free limits. It is written for someone who is not a sysadmin: short steps, every command spelled out.

It does **not** repeat the whole home-server guide. Where a step is the same, it points to [deploy.md](deploy.md) and tells you which part to follow.

**Time needed:** about 1.5 hours the first time. Most of it is waiting for the account, the machine and the first build.

> **What is verified and what is not.** Written 2026-12-02 without internet access. Everything about Oracle's website, limits and rules below comes from memory of Oracle's documentation, so it is marked **(check)**. Oracle renames buttons and changes limits. Before you rely on a number, open Oracle's page "Always Free Resources" (docs.oracle.com, search for that title) and compare. The Docker, Compose and ARM parts were checked by reading the repo's files (section 2 says what and how). No machine was actually built.

---

## 0. What you will end up with

```
 your phone or laptop
        │  https://ledge.yourdomain.com
        ▼
 Cloudflare ◄──── an outbound-only connection opened BY the Oracle machine
        │         (so the machine needs NO open inbound ports)
        ▼
 Oracle machine (Ubuntu, ARM, Docker)
   cloudflared (its own, shared by every app) ──► localhost:3000 ──► app (Ledge) ──► db (Postgres, not reachable from outside)
   backup ──► ./backups ──► copied OFF the machine every night (rclone)
```

Same shape as the home server. The only differences: the machine is in Oracle's data centre, and it is ARM (see section 2).

---

## 1. Why you must keep backups off the machine

Always Free means Oracle can take things back. Read this before you start.

- **Idle machines can be reclaimed (check).** Oracle may stop and reclaim an Always Free machine that stays almost idle for a week (very low CPU, network and memory use). Ledge with one user is quiet. Treat this as a real risk.
- **"Out of host capacity" (check).** Free ARM machines are popular. In busy regions, creating one can fail for days.
- **Free accounts have fewer guarantees (check).** There is no support promise and Oracle can close an account that breaks its terms.

So the rule is simple: **the nightly backup must leave the machine** (section 9), and you must have tried one restore (section 10). Then losing the machine costs you a few hours, not your data.

---

## 2. Is Ledge's Docker setup ARM-ready? (checked)

The Oracle free machine is **ARM** (`linux/arm64`, also called aarch64). Most home PCs are x86. Docker images must exist for ARM, and nothing may be built only for x86.

I read `Dockerfile`, `docker-compose.yml`, `scripts/` and `pnpm-lock.yaml`. Result: **nothing is x86-only, and no file needed to change.** Docker picks the right build for the machine by itself, so the same files still work on the laptop.

| Image or package                                         | Used for                         | ARM (arm64) build                                                                                       |
| -------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `node:26-alpine`                                         | build stages and the running app | Yes. Official Node images are multi-architecture, and Alpine variants include `linux/arm64` (check)     |
| `postgres:18`                                            | the database                     | Yes. The official Postgres image is multi-architecture (check)                                          |
| `postgres:18-alpine` + Alpine package `age`              | the `backup` container           | Yes. Alpine builds its packages (`age` is in its `community` repo) for every architecture (check)       |
| `cloudflare/cloudflared` (outside Ledge, section 8.1)    | the tunnel's connector           | Yes. Cloudflare publishes `linux/arm64` (check)                                                         |
| `pnpm` installed with `npm install -g`                   | the build                        | Pure JavaScript, so no issue                                                                            |
| Next.js, Tailwind, lightningcss and similar native tools | `pnpm build`                     | `pnpm-lock.yaml` already lists their `linux-arm64-musl` versions (36 entries), which Alpine on ARM uses |
| `scripts/*.sh`, `wget` health check                      | backups, restore, deploy         | Plain shell and Alpine tools; no architecture in them                                                   |

Notes:

- **The build happens on the Oracle machine itself**, so it is a native ARM build. No emulation, no cross-building. That is why the first `docker compose up -d --build` is the only slow step (about 5 to 10 minutes on 2 OCPU, check).
- **Two things I could not test** because no ARM machine or Docker build was available: the real build, and the real start. If either fails, copy the first error line and the failing step name; it will name the package or image at fault. Nothing in the files suggests it will.
- If you ever build an image on a laptop to push to the machine, build for the right target: `docker buildx build --platform linux/arm64 ...`. You do not need this for the steps below.

---

## 3. Make the Oracle account

1. Go to Oracle's Cloud Free Tier page (search "Oracle Cloud Free Tier") and choose **Start for free** (check).
2. Fill in your name and email, and choose your **home region**. **This choice is permanent (check)**, and Always Free ARM machines can only be made in your home region. Pick one near you. For India, Mumbai or Hyderabad are the usual choices (check). Busy regions may run out of free capacity (section 1), but you cannot change region later without a new account.
3. Verify with a card. Oracle makes a small temporary hold (check) to prove the card is real. **You are not charged** as long as you only make Always Free resources. Look for the "Always Free" label on everything you create.
4. Wait for the "your account is ready" email. It can take from minutes to a day (check).
5. Turn on two-step sign-in for your Oracle account. This account can create machines, so protect it like a bank login.

You may be offered an upgrade to "Pay As You Go". Skip it for now. (Later note in section 12.)

---

## 4. Create the machine

In the Oracle Console (the website after you sign in): menu, then **Compute**, then **Instances**, then **Create instance** (check).

1. **Name:** `ledge`.
2. **Image:** click **Change image**, pick **Canonical Ubuntu** and the newest **LTS** version that is shown for ARM (24.04 or newer). (check)
3. **Shape:** click **Change shape**, choose **Ampere**, then **VM.Standard.A1.Flex**. Set **2 OCPU and 12 GB memory**. Ledge needs far less, but Docker builds the app here and 12 GB makes that smooth. The free limit is 4 OCPU and 24 GB in total across all your machines (check), so this leaves half for something else.
4. **Networking:** keep the default new network. Make sure **Assign a public IPv4 address** is on. You need it to log in with SSH (section 5), even though the website will not use it.
5. **SSH keys:** choose **Generate a key pair for me** and **download both files** (private and public). Keep the private key file safe; you cannot get it again. Or paste your own public key if you already have one.
6. **Boot volume:** the default (about 47 GB) is fine. Free storage is 200 GB in total (check).
7. Click **Create**. Wait until the state says **Running**. Copy the **Public IP address**.

**If you get "Out of host capacity" (or "Out of capacity for shape VM.Standard.A1.Flex"):**

- Oracle has no free ARM machines in that spot right now. It is common and it is not your fault.
- Try another **Availability domain** (there is a drop-down at the top of the Placement section, if your region has more than one).
- Try again later: early in the morning or at night in your region often works. Retry a few times a day for a few days.
- Try a smaller size (1 OCPU, 6 GB). You can resize later.
- Do not pay to fix it unless you want to. Section 12 explains the paid route.

---

## 5. Log in, and lock the machine down

On your own computer, open a terminal. Move the private key somewhere safe and restrict it (Mac or Linux; on Windows, use the same command in Git Bash or WSL):

```bash
chmod 600 ~/Downloads/ssh-key-*.key
ssh -i ~/Downloads/ssh-key-XXXX.key ubuntu@PUBLIC_IP
```

Replace the file name and `PUBLIC_IP`. The user name is `ubuntu` on Ubuntu images (check). Type `yes` if it asks about the fingerprint. You should see a prompt like `ubuntu@ledge:~$`.

### 5.1 Update it

```bash
sudo apt update && sudo apt -y upgrade
sudo reboot
```

Wait a minute, log in again.

### 5.2 The firewall: no inbound ports

Ledge reaches the world through the Cloudflare Tunnel, which the machine opens **outward**. So the website needs **no inbound port at all**. Do not open 80, 443 or 3000.

There are two firewalls: Oracle's network rules (outside the machine) and the machine's own.

**Oracle network rules (the Security List):** Console, then **Networking**, **Virtual cloud networks**, your network, your subnet, **Security Lists**, the default list (check). The only inbound (Ingress) rule you want is **TCP port 22 (SSH)**. Delete any other ingress rule you did not make on purpose.

To limit SSH further, edit that rule and change **Source CIDR** from `0.0.0.0/0` to your own address, written `YOUR.IP.ADDRESS/32` (search "what is my IP"). The catch: home addresses change, and if yours does you will lock yourself out of SSH until you edit the rule in the Console again (the Console always works). If that is annoying, keep `0.0.0.0/0` and rely on the key-only login in 5.3, which is already strong.

**The machine's own firewall:** Oracle's Ubuntu images come with a strict iptables setup that already blocks everything except SSH (check). Do not loosen it. You can look at it with `sudo iptables -L INPUT -n --line-numbers`. Leave it alone; the tunnel needs no inbound rule.

### 5.3 SSH hygiene

Oracle images already allow only key logins (no password) (check). Confirm:

```bash
sudo grep -i '^PasswordAuthentication' /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf
```

You want `PasswordAuthentication no`. If you see `yes`, change it to `no`, then `sudo systemctl restart ssh`.

---

## 6. Install Docker, git and openssl

This is [deploy.md](deploy.md) steps 2.2 and 2.3, but check the Docker part against Docker's current instructions for Ubuntu (https://docs.docker.com/engine/install/ubuntu/) because the machine is ARM. The commands are the same; Docker's repository serves ARM packages automatically. Short version:

```bash
sudo apt -y install ca-certificates curl git openssl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Log out and in again (`exit`, then `ssh` again) so the group applies. Then check:

```bash
docker version
docker compose version
uname -m
```

`uname -m` should print `aarch64`. That confirms you are on ARM. `docker run --rm hello-world` should print a hello message.

---

## 7. Get Ledge and fill in its settings

Follow [deploy.md](deploy.md) section 3 (get the code) and section 4 (create `.env`). The short version:

```bash
git clone https://github.com/YOUR-NAME/ledge.git ~/ledge   # use the repository address you use for Ledge
cd ~/ledge
cp .env.production.example .env
```

(If the repository is private, section 3 of deploy.md shows how to use a deploy key or token.)

Make the three secrets, exactly as deploy.md 4.2:

```bash
openssl rand -hex 24      # POSTGRES_PASSWORD
openssl rand -base64 32   # BETTER_AUTH_SECRET
id -u; id -g              # BACKUP_UID and BACKUP_GID (on Ubuntu usually 1000 and 1000)
```

Edit `.env` (`nano .env`, save with Ctrl+O then Enter, exit with Ctrl+X). The template `.env.production.example` explains every line. For Oracle:

- `BETTER_AUTH_URL=https://ledge.yourdomain.com` (your real address; keep the same address you use now if you are moving).
- **`BETTER_AUTH_SECRET`: use the same value as your old server if you can.** Then your current logins keep working. If you cannot, people just sign in again.
- `ALLOW_SIGNUP=true` only until your account exists (or `false` right away if you restore your data in section 10, because your account comes with it).
- Optional keys (Groq, Google, Resend, VAPID) can be copied from the old `.env`.

Then make the backups folder yourself (deploy.md 4.4), so Docker does not make it owned by root:

```bash
mkdir -p ~/ledge/backups
```

---

## 8. Start Ledge

```bash
cd ~/ledge
docker compose up -d --build
```

Docker now builds Ledge **on the machine, for ARM**. The first run takes several minutes. Watch it with:

```bash
docker compose ps
docker compose logs -f app
```

(Ctrl+C leaves the logs.) You want `db` and `app` as **healthy/running**, and `migrate` as **exited (0)**. Test from the machine itself:

```bash
curl -s http://127.0.0.1:3000/api/health
```

It should answer with a short "ok" message. Each Ledge container has a memory cap (`mem_limit` in `docker-compose.yml`), so it cannot starve the other apps on the machine; `docker stats --no-stream` shows use against each cap. If a container keeps restarting, `docker inspect <container> --format '{{.State.OOMKilled}}'` printing `true` means it hit its cap: raise it in `docker-compose.yml`. More detail and troubleshooting: [deploy.md](deploy.md) section 5 and section 12.

### 8.1 Connect the Cloudflare Tunnel

**How it runs now (2026-12-14):** the machine has **one** tunnel (named `oracle`, managed in the dashboard) and **one** connector for every app on it. The connector does not belong to Ledge: it runs on its own in `~/oracle-tunnel/` (compose project `oracle-tunnel`, container `oracle-tunnel-cloudflared-1`) with `network_mode: host`, and its own `.env` holds the tunnel token. Because it uses the machine's network, every route points at `http://localhost:<port>`:

| App       | Route service           | Published by                                    |
| --------- | ----------------------- | ----------------------------------------------- |
| Ledge     | `http://localhost:3000` | `~/ledge/docker-compose.yml` (`127.0.0.1:3000`) |
| Portfolio | `http://localhost:3001` | `~/portfolio27/deploy/compose.prod.yaml`        |
| Trackr    | `http://localhost:3100` | `~/trackr/compose.yaml`                         |

Rules:

- Keep Ledge's `127.0.0.1:3000` mapping. If you change `APP_PORT`, change Ledge's route at the same time (Zero Trust → Networks → Tunnels → oracle → Routes), or the site shows 502.
- Never start a cloudflared from Ledge. A second connector joins the same tunnel and fails about half the requests.
- Do not edit or stop the connector from Ledge's folder. A new app on the machine picks a free `127.0.0.1` port and gets one more route on the `oracle` tunnel.

**Setting it up on a fresh machine:** create a tunnel in the dashboard, then in a folder of its own (for example `~/oracle-tunnel/`) put a `.env` with `TUNNEL_TOKEN=<token>` and a `compose.yaml` like this, and start it with `docker compose up -d`:

```yaml
services:
  cloudflared:
    image: cloudflare/cloudflared:latest
    restart: unless-stopped
    network_mode: host
    command: tunnel --no-autoupdate run
    environment:
      TUNNEL_TOKEN: ${TUNNEL_TOKEN}
```

Then add the route `ledge.yourdomain.com` → `http://localhost:3000`.

**If it breaks:** `docker logs oracle-tunnel-cloudflared-1 --tail 30` shows the connector; the dashboard should show the tunnel Healthy with exactly 1 replica; `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/` tells whether Ledge or the route is at fault.

**Moving from the home server:** do not point the hostname at the new tunnel until your data is restored (section 10), or visitors will see an empty Ledge. When you are ready, change the hostname's service in Cloudflare so it uses the new tunnel, and stop Ledge at home.

Open `https://ledge.yourdomain.com` on your phone. You should see the sign-in page.

---

## 9. Backups, encrypted and copied off the machine

Do this **before** you put real data here.

1. **Make the age key** exactly as [deploy.md](deploy.md) section 9.2a (key pair on your own computer; the public key goes in the server's `.env` as `BACKUP_AGE_RECIPIENT`; the private key stays off the server, in your password manager). Then:

   ```bash
   docker compose up -d --build
   ```

   The backup container is rebuilt with `age` (this is the `postgres:18-alpine` + `age` image from section 2; it also has an ARM build).

2. **Make a backup now** and check the file ends in `.sql.gz.age` (deploy.md 9.1):

   ```bash
   docker compose run --rm --entrypoint "sh /backup.sh once" backup
   ls -l backups/daily
   ```

3. **Copy backups off the machine every night** with rclone, deploy.md section 9.2 (Option A). Short version:

   ```bash
   sudo apt install -y rclone
   rclone config          # remote name: offsite
   crontab -e
   ```

   Cron line (the Ubuntu user is `ubuntu`, so the path is `/home/ubuntu`):

   ```
   30 3 * * * rclone copy /home/ubuntu/ledge/backups offsite:ledge-backups >> /home/ubuntu/rclone-ledge.log 2>&1
   ```

   Pick an offsite place that is **not Oracle** (Backblaze B2, Google Drive and so on). If Oracle closes your account, a backup stored inside Oracle goes with it. After a few days run `rclone ls offsite:ledge-backups` to confirm files arrive.

4. **Get an email when the site or a backup fails**: deploy.md section 9.5.

---

## 10. Move your existing data (from the laptop or home server)

You do this once, with a backup of the old Ledge.

1. **On the old machine**, make a fresh backup (the nightly job already makes one; or follow deploy.md 9.1). Stop people writing to Ledge: you will lose anything saved on the old one after this backup.
2. **Copy the file to the Oracle machine** from your own computer (or old server):

   ```bash
   scp -i ~/Downloads/ssh-key-XXXX.key ledge-2026-12-02-2100.sql.gz ubuntu@PUBLIC_IP:~/ledge/
   ```

   Use the real file name. If it ends in `.age`, you also need the private key for the next step (copy it for the restore only, then delete it from the server).

   No backup file? On the old machine, you can make one directly: `docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > ledge-move.sql.gz`.

3. **Practice restore first** (does not touch live data), then the real one. [deploy.md](deploy.md) sections 9.3 and 9.4 explain what they do:

   ```bash
   cd ~/ledge
   sh scripts/restore.sh ledge-2026-12-02-2100.sql.gz
   sh scripts/restore.sh ledge-2026-12-02-2100.sql.gz --live
   ```

   For an encrypted file add `--identity ledge-backup.key` (needs `sudo apt install -y age`).

   The restore prints the number of users, lists, tasks and money entries. They should match the old Ledge. Make sure Steps 7 and 8 happened first, so the database and tables exist.

4. Sign in at your address. Check a few tasks and expenses. Then point the hostname at this machine (section 8.1) and shut the old one down.

Keep the old machine's data for a week before deleting it.

---

## 11. Updating Ledge later

Same as the home server: `sh scripts/deploy.sh` (deploy.md section 10). It takes a safety backup, pulls the new code, rebuilds natively on ARM, checks health and tidies old images.

Useful: `df -h` now and then. The build leaves old images behind; `scripts/deploy.sh` prunes them.

---

## 12. Free-tier caveats and moving to a paid provider later

**Caveats, again (all check):**

- Idle machines can be reclaimed. Backups off the machine are your insurance (section 9).
- Capacity: if the machine is ever deleted, making a new free one can fail with "out of host capacity" for days.
- Upgrading the account to Pay As You Go is optional. As far as I remember, Always Free resources stay free after upgrading, the card is only charged for resources beyond the free limits, and upgraded accounts get much better access to capacity. Confirm this on Oracle's pages before you upgrade. If you do, set a budget alert (Console, Billing, Budgets) so a mistake cannot become a surprise bill.
- Oracle's rules and limits change. Re-read "Always Free Resources" once a year.

**Moving to a paid provider (Hetzner, DigitalOcean, another cloud, or a home box) later:** nothing here locks you in. It is the same Compose file on any Linux machine with Docker.

1. Make the new machine and follow deploy.md (or this guide) sections 5 to 8.
2. Copy the latest backup over and run `scripts/restore.sh ... --live` (section 10).
3. Point the Cloudflare hostname at the new tunnel.
4. Stop and delete the Oracle machine.

If the new machine is x86 instead of ARM, still nothing changes: Docker builds for whatever machine it runs on (section 2).

---

## 13. Checklist

- [ ] Account made, two-step sign-in on, card is not charged (only "Always Free" resources made)
- [ ] Machine is A1.Flex, Ubuntu, `uname -m` prints `aarch64`
- [ ] Only SSH (port 22) is open inbound, key login only
- [ ] `.env` filled in; `BETTER_AUTH_URL` is your https address
- [ ] `docker compose up -d --build` works; health check answers
- [ ] Tunnel route set; the site opens over https
- [ ] `BACKUP_AGE_RECIPIENT` set; private key stored off the server
- [ ] Backups copied nightly to a place that is not Oracle; checked after a few days
- [ ] Alerts for the site, the backup and the offsite copy set up and tested (deploy.md 9.5)
- [ ] Old data restored and checked; practice restore done once
- [ ] `ALLOW_SIGNUP=false` once your account exists
