# Putting Osprey Quest, and other sites, on a server

For a **demonstration with sample accounts and made-up information**. Before real students join, finish the approvals in [Security and privacy](security-and-privacy.md).

Type passwords only on the server. Never put them in a chat, an email, or GitHub.

## 1. What you need

- A VPS (virtual private server) with **plain Ubuntu 24.04**, 2 processors, 4 GB of memory, 40 GB of disk, and full ("root") access. Shared hosting won't work.
- A web address you own, such as `quest.example.org`. Each extra site needs its own, and they can share one name: `quest.example.org`, `news.example.org`.
- Room for what you plan to run. 4 GB of memory should be enough for the game with a few plain sites or one small app beside it. For several apps, plan on 8 GB.
- The server's IP address, which is four numbers such as `203.0.113.10`. The hosting company shows it after you buy.

## 2. Point the web address at the server

Where you bought the address, open its DNS settings and add one record for each site. They all lead to the same server:

| Type | Name | Value |
|---|---|---|
| A | `quest`, or `@` for the whole address | The server's IP address |
| A | `news`, for a second site | The same IP address |

Don't add an AAAA record. With one, some visitors would share a single sign-in limit. The change can take from a few minutes to a day.

## 3. Prepare the server

On your own computer, open Terminal (Mac) or PowerShell (Windows) and sign in, with your server's IP address. Some companies give you a user name other than `root`.

```bash
ssh root@203.0.113.10
```

The first time, it asks whether you trust the server. Type `yes`.

Now run these on the server, one at a time. They update it, install what the game needs, and turn on automatic security updates:

```bash
sudo apt update && sudo apt upgrade -y
```

```bash
sudo apt install -y docker.io docker-compose-v2 docker-buildx git ufw unattended-upgrades
```

Next, close every door except sign-in and the website. Keep them in this order, so you don't lock yourself out:

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443
```

```bash
sudo ufw --force enable
```

Restart the server, wait a minute, and sign in again:

```bash
sudo reboot
```

## 4. Install the game

```bash
sudo git clone https://github.com/waleadnj/em_engage_game.git /opt/osprey-quest
```

```bash
sudo /opt/osprey-quest/deploy/osprey.sh setup
```

It asks for two things:

1. **The web address**, such as `quest.example.org`.
2. **A password for the sample accounts.** Nothing shows while you type. Choose one you don't use anywhere else, because you'll share it. The password in the README won't work: it's public, so anyone could use it to become the administrator.

It also sets up the **front door** in `/opt/front-door`: one small service that answers every visitor and sends them to the right site. That is what lets you [add more sites](#more-sites-on-the-same-server) later.

It adds all the sample trails, campus places, badges and accounts, makes its other passwords itself, and sets up HTTPS. The first time takes several minutes. When it finishes, open your web address. If the browser says the connection isn't secure, wait a few minutes: the certificate may still be on its way.

If the repository is private, `git clone` asks for a sign-in. GitHub doesn't accept your normal password there. Use a read-only [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) instead.

## 5. Invite people

Try each account yourself, then send the address, one of these emails, and the password you chose:

| Email | What they see |
|---|---|
| student@example.test | The game: trails, campus map, badges, leaderboard |
| parent@example.test | The game for parents and guardians |
| writer@example.test | Writing trails and places |
| publisher@example.test | Also publishing, badges, levels, settings and reports |
| admin@example.test | Also people and roles |

**Give the last three only to people you trust.** Those accounts can change what everyone sees.

- People who share an account share its progress. Anyone who wants a fresh start can choose **Create account** and play right away.
- If someone changes a sample account's password or role, or you want a new password, run `sample-accounts on`. It puts the accounts back and signs everyone out. Progress is kept.
- When the demonstration is over, run `sample-accounts off`.

### Use your own administrator account

You don't need one for a demonstration. For anything longer, create your own account on the site **first**, then run this with your email:

```bash
sudo /opt/osprey-quest/deploy/osprey.sh admin you@example.edu
```

Emails aren't checked while email is off, so make sure an account really belongs to someone before you give it a staff role under **People**.

## More sites on the same server

Every site shares the front door, which gets each one its own HTTPS certificate. Updating, stopping or breaking one site doesn't affect the others. Set up the game first (step 4), because that installs the front door.

For each new site, **first** add its DNS record (step 2). Then follow the kind of site it is.

### A site made of plain files

For HTML pages, with or without images and scripts:

```bash
sudo /opt/front-door/sites.sh add-files news.example.org
```

It's live at once, with a placeholder page. Put the real files in `/opt/front-door/files/news.example.org`, where `index.html` is the home page. To copy a folder there, run this on your own computer:

```bash
scp -r ./my-site/* root@203.0.113.10:/opt/front-door/files/news.example.org/
```

Everything in that folder is public, so never put passwords or private documents there.

### A site that runs as an app

For anything with its own program or database, such as another game or WordPress. Give each app its own folder in `/opt`, with a `compose.yaml` like this one:

```yaml
name: news
services:
  app:
    image: the-app-image
    restart: unless-stopped
    networks:
      default:
      web:
        aliases: [news]
  db:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes: ["database:/var/lib/postgresql/data"]
volumes:
  database:
networks:
  web:
    external: true
```

Four things matter:

- **Each app needs its own `name` and its own alias**, here `news`. The game uses `osprey-quest`.
- **Only the part that answers visitors joins `web`.** Databases stay out of it.
- **Never add `ports:`.** Docker opens those to the whole internet, even past the firewall. The front door doesn't need them.
- **Keep `restart: unless-stopped`**, or the site won't come back after the server restarts.

Start the app from its folder:

```bash
cd /opt/news && sudo docker compose up -d
```

Then connect its address to its alias and the port the app uses inside its container:

```bash
sudo /opt/front-door/sites.sh add-app news.example.org news:3000
```

### If you ask Claude to build another site

Paste this with your request, so that it fits this server:

> It will run on an Ubuntu server with Docker, next to other sites, behind a shared Caddy front door that handles HTTPS. Give it its own compose.yaml with a unique project name. Only the web container joins the external Docker network called "web", with a unique alias. Don't publish any ports. It should serve plain HTTP inside the container, read the visitor's IP address from the X-Real-IP header, use restart: unless-stopped, keep its secrets in a private .env file, and make its own daily backups.

### Manage the sites

Each one starts with `sudo /opt/front-door/sites.sh`, followed by:

| Command | What it does |
|---|---|
| `list` | Shows every site on the server |
| `remove` and an address | Stops answering for a site. Its files and data are kept |
| `update` | Gets the newest version of the front door. Do this every month or so |
| `logs` | Shows recent messages, such as certificate problems |

### What sharing a server means

- **Backups cover only the game.** Every other site needs its own.
- **Sites share the server's memory and disk**, so a busy or broken one can slow the rest. Check with `free -h` and `df -h`.
- **A break-in through one site puts the others at risk.** Keep every app updated, and remove those you no longer use. When real students join, move the game to a server of its own, or one that Stockton runs.

## Everyday commands

Each one starts with `sudo /opt/osprey-quest/deploy/osprey.sh`, followed by:

| Command | What it does |
|---|---|
| `status` | Shows whether everything is running, and the newest backup |
| `logs` | Shows recent messages from the game and the front door, useful when asking for help |
| `update` | Saves a backup, then gets and starts the newest version from `main` |
| `backup` | Saves a copy of everything now |
| `restore` | Lists the copies. Add a file name to go back to it |
| `sample-accounts on` or `off` | Gives the sample accounts a new password and puts them back as they were, or closes them |
| `site-password on` or `off` | Asks every visitor for one extra password before they see anything, or stops asking. Off unless you turn it on |
| `apply` | Restarts with changed settings |

The game starts by itself when the server restarts.

### Undo an update

`update` ends by showing the exact command that goes back to the version before. Run it in the game's folder, as an administrator:

```bash
sudo -i
```

```bash
cd /opt/osprey-quest/deploy
```

Then paste the command it showed. If you installed the game before other sites were possible, going back past that one update needs this first. It takes every site offline until you update again:

```bash
docker compose -f /opt/front-door/compose.yaml down
```

If the older version doesn't work with the newer data, also `restore` the backup that `update` made.

### Backups

A copy is saved every day in `/opt/osprey-quest/deploy/backups` and kept for two weeks. **These are on the same server, so they don't help if the server itself is lost.** At least once a week, copy the newest to somewhere safe. Run this on your own computer:

```bash
scp -r root@203.0.113.10:/opt/osprey-quest/deploy/backups ./osprey-backups
```

Backups hold people's emails and answers, so keep them as private as the site. Also keep a copy of `deploy/.env` somewhere safe, such as a password manager.

## Forgotten passwords while email is off

Nobody can reset their own password. They ask an administrator, who finds them under **People**, chooses **Make a reset link**, and sends them the link. It works once, for one hour.

An administrator can't make a link for themselves, so have at least two administrators.

## Turn email on later

You need an email service and its SMTP details. Many hosting companies block the usual ports (25, 465, and 587), so look for a service that also offers 2525.

1. Open the settings:

```bash
sudo nano /opt/osprey-quest/deploy/.env
```

2. Change `EMAIL_ADAPTER` to `'smtp'` and fill in the lines under it. Keep the single quotes. Save with Ctrl+O and Enter, then leave with Ctrl+X.
3. Start with the new settings, then test them:

```bash
sudo /opt/osprey-quest/deploy/osprey.sh apply
```

```bash
sudo /opt/osprey-quest/deploy/osprey.sh test-email you@example.edu
```

From then on, people confirm their email and reset their own passwords. **Anyone who signed up while email was off has to confirm their email the next time they sign in**, so an account with a made-up address stops working. The sample accounts keep working until you close them. To turn email off again, set `EMAIL_ADAPTER` to `'off'` and run `apply`.

## Make sign-in to the server safer

Once you can sign in with an SSH key, turn off passwords, because strangers guess at them constantly. Keep this window open until you've checked that a second one can still sign in.

```bash
echo 'PasswordAuthentication no' | sudo tee /etc/ssh/sshd_config.d/00-keys-only.conf
```

```bash
sudo systemctl restart ssh
```

If you get locked out, the hosting company's control panel usually has a console that still works.

## Move to another server

1. On the old server, run `backup`. Copy the newest backup and `deploy/.env` to your own computer.
2. Set up the new server with steps 2 to 4, but add `--empty` after `setup`. That leaves out the samples.
3. Copy the backup into the new server's `deploy/backups`, then run `restore` with its name.

This moves the game only. Other sites move separately: copy their folders, then add them to the new front door.

The new server keeps its own `.env`. Everyone keeps their account and progress, but has to sign in again. If email was set up, copy those lines across too.
