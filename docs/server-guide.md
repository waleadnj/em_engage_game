# Putting Osprey Quest on a server

For a **staff trial with made-up student information**. Before real students join, finish the approvals in [Security and privacy](security-and-privacy.md).

Type passwords only on the server. Never put them in a chat, an email, or GitHub.

## 1. What you need

- A VPS (virtual private server) with **plain Ubuntu 24.04**, 2 processors, 4 GB of memory, 40 GB of disk, and full ("root") access. Shared hosting won't work.
- A web address you own, such as `quest.example.org`.
- The server's IP address, which is four numbers such as `203.0.113.10`. The hosting company shows it after you buy.

## 2. Point the web address at the server

Where you bought the address, open its DNS settings and add one record:

| Type | Name | Value |
|---|---|---|
| A | `quest`, or `@` for the whole address | The server's IP address |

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

It asks for:

1. **The web address**, such as `quest.example.org`.
2. **A shared password** for the whole site. Say yes for a trial. Visitors type the user name `osprey` and this password before they see anything.
3. **Sample trails and places.** Say yes to have something to play.

It makes the other passwords itself and keeps them in `deploy/.env`. The first time takes several minutes. When it finishes, open your web address. If the browser says the connection isn't secure, wait a few minutes: the certificate may still be on its way.

If the repository is private, `git clone` asks for a sign-in. GitHub doesn't accept your normal password there. Use a read-only [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) instead.

## 5. Make yourself the administrator

Create your own account on the site **first**, then run this with your email:

```bash
sudo /opt/osprey-quest/deploy/osprey.sh admin you@example.edu
```

Reload the site. You can now give other people staff roles under **People**. Emails aren't checked while email is off, so make sure an account really belongs to someone before you give it a role.

## Everyday commands

Each one starts with `sudo /opt/osprey-quest/deploy/osprey.sh`, followed by:

| Command | What it does |
|---|---|
| `status` | Shows whether everything is running, and the newest backup |
| `logs` | Shows recent messages, useful when asking for help |
| `update` | Saves a backup, then gets and starts the newest version from `main` |
| `backup` | Saves a copy of everything now |
| `restore` | Lists the copies. Add a file name to go back to it |
| `site-password on` or `off` | Changes or removes the shared password |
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

Then paste the command it showed. If the older version doesn't work with the newer data, also `restore` the backup that `update` made.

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

From then on, people confirm their email and reset their own passwords. **Anyone who signed up while email was off has to confirm their email the next time they sign in**, so an account with a made-up address stops working. To turn email off again, set `EMAIL_ADAPTER` to `'off'` and run `apply`.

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
2. Set up the new server with steps 2 to 4. Say no to the sample trails.
3. Copy the backup into the new server's `deploy/backups`, then run `restore` with its name.

The new server keeps its own `.env`. Everyone keeps their account and progress, but has to sign in again. If email was set up, copy those lines across too.
