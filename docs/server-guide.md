# Putting Osprey Quest on a server

For a **demonstration with sample accounts and made-up information**. Before real students join, finish the approvals in [Security and privacy](security-and-privacy.md).

Type passwords only on the server. Never put them in a chat, an email, or GitHub.

## 1. What you need

- A VPS (virtual private server) with **plain Ubuntu 24.04** (26.04 works too, but [needs one more step](#if-the-database-cant-start)), 2 processors, 4 GB of memory, 40 GB of disk, and full ("root") access. Shared hosting won't work.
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

It asks for two things:

1. **The web address**, such as `quest.example.org`.
2. **A password for the sample accounts.** Nothing shows while you type. Choose one you don't use anywhere else, because you'll share it. The password in the README won't work: it's public, so anyone could use it to become the administrator.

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

## Everyday commands

Each one starts with `sudo /opt/osprey-quest/deploy/osprey.sh`, followed by:

| Command | What it does |
|---|---|
| `status` | Shows whether everything is running, and the newest backup |
| `logs` | Shows recent messages, useful when asking for help |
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

From then on, people confirm their email and reset their own passwords. **Anyone who signed up while email was off has to confirm their email the next time they sign in**, so an account with a made-up address stops working. The sample accounts keep working until you close them. To turn email off again, set `EMAIL_ADAPTER` to `'off'` and run `apply`.

## If the database can't start

On Ubuntu 26.04, a security update can stop programs inside a Docker container from signaling each other. The database needs that, so it hangs at the start and says nothing. To see your version, run `grep PRETTY_NAME /etc/os-release`.

The simplest cure is a server with Ubuntu 24.04. To stay on 26.04, turn off the one setting behind it:

```bash
echo 'kernel.apparmor_restrict_unprivileged_unconfined=0' | sudo tee /etc/sysctl.d/90-docker-signals.conf && sudo sysctl --system > /dev/null
```

This gives up one layer of protection, which makes it harder for a program already running on the server to get around its limits. Docker's other protections stay on. That is reasonable for a demonstration, but not for a server with real students' information.

If the game was already installed when this happened, remove the stuck database container, which has stored nothing yet, and carry on. **Only do this if the game has never worked on this server.**

```bash
sudo docker rm -f osprey-quest-db-1
```

```bash
sudo /opt/osprey-quest/deploy/osprey.sh apply
```

```bash
sudo /opt/osprey-quest/deploy/osprey.sh sample-content
```

```bash
sudo /opt/osprey-quest/deploy/osprey.sh sample-accounts on
```

Docker has since corrected this. Once your server has a version with the correction, delete `/etc/sysctl.d/90-docker-signals.conf` and restart the server.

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

The new server keeps its own `.env`. Everyone keeps their account and progress, but has to sign in again. If email was set up, copy those lines across too.
