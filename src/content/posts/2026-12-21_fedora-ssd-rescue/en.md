---
title: "Rescuing my Fedora SSD after a frozen upgrade"
date: 2026-12-21T21:46:00Z
cover: /posts/fedora-ssd-rescue-cover.webp
tags: [linux, fedora, recovery]
---
My portable Fedora works again, with every file still on it. It took a forced power-off to break it, and two separate fixes to get it back: three files with the wrong owner and label, and an upgrade that had only half happened.

## Why Linux on an external SSD

I wanted one Linux that moves between my gaming PC and my Surface Laptop 4, with nothing to sync. A 500 GB SanDisk SSD with Fedora 44 does exactly that. My university files and my whole customised setup live on it.

## How it broke

I was working on a university project. The SSD and an external monitor hung off a UGREEN hub, and I started `dnf upgrade`. That seems to have been too much: the system froze, and I forced it off.

![Kernel panic screen: attempted to kill init, exit code 0x00007f00, with a large QR code](/posts/fedora-ssd-rescue-cover.webp)

Then came this, the worst moment of the story. (The picture is rebuilt from my phone photo. I replaced the QR code, because the real one contains hardware addresses.)

Scanning the code got me nowhere. Much later we decoded it from the photo: it holds the kernel log. The panic happened while shutting down, and exit code 127 means a program could not be run, here because a system library was missing.

A first round of troubleshooting with Claude Code, back and forth, did not get me a working system.

## The rescue

Months later I tried again with Claude Code, with one rule: no data gets lost.

<div class="diagram"><svg viewBox="0 0 750 120" role="img" aria-label="Four steps: image the disk, diagnose read-only, fix three files, finish the upgrade"><defs><marker id="fa" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path class="ah" d="M0 0L8 4L0 8z"/></marker></defs><rect class="n" x="10" y="40" width="160" height="58" rx="10"/><text class="t" x="90" y="66" text-anchor="middle">Full image</text><text class="s" x="90" y="84" text-anchor="middle">87 GB backup</text><circle class="b" cx="90" cy="40" r="10"/><text class="bn" x="90" y="44" text-anchor="middle">1</text><path class="l" d="M170 69H198" marker-end="url(#fa)"/><rect class="n" x="200" y="40" width="160" height="58" rx="10"/><text class="t" x="280" y="66" text-anchor="middle">Diagnose</text><text class="s" x="280" y="84" text-anchor="middle">read-only</text><circle class="b" cx="280" cy="40" r="10"/><text class="bn" x="280" y="44" text-anchor="middle">2</text><path class="l" d="M360 69H388" marker-end="url(#fa)"/><rect class="n" x="390" y="40" width="160" height="58" rx="10"/><text class="t" x="470" y="66" text-anchor="middle">Fix 3 files</text><text class="s" x="470" y="84" text-anchor="middle">owner and label</text><circle class="b" cx="470" cy="40" r="10"/><text class="bn" x="470" y="44" text-anchor="middle">3</text><path class="l" d="M550 69H578" marker-end="url(#fa)"/><rect class="n" x="580" y="40" width="160" height="58" rx="10"/><text class="t" x="660" y="66" text-anchor="middle">Finish upgrade</text><text class="s" x="660" y="84" text-anchor="middle">database and files</text><circle class="b" cx="660" cy="40" r="10"/><text class="bn" x="660" y="44" text-anchor="middle">4</text></svg></div>
<p class="caption">Each step could be undone with the one before it in place.</p>

**1. Image first.** Before anything touched the SSD, we copied the whole disk to an image on the PC. The main partition took 16 minutes, checking the copy another 21.

**2. Look, do not touch.** The SSD was mounted read-only in WSL2 on Windows.

```bash
dnf history info 80   # the transaction that never finished
rpm -Va               # which files differ from what the database expects
ls -Z /usr/lib64/systemd/libsystemd-shared-*   # owner and SELinux label
```

**3. The boot fix.** In the first troubleshooting round, three libraries had been copied onto the SSD by hand. They belonged to a normal user and carried the SELinux label of a temporary file. One of them is needed by the very first process that starts, and SELinux does not let it load a temporary file.

```bash
chown -h root:root FILE
chcon -h system_u:object_r:lib_t:s0 FILE
```

Five files and links, a few seconds of work. The next boot reached the login screen. That was the best moment.

**4. Finish the upgrade.** The upgrade had 842 items and never finished. For about a hundred packages the database said "new" while the disk still held the old files. So we took a snapshot, removed the stale old entries, ran the upgrade again and reinstalled whatever was still old.

```bash
rpm -e --justdb OLD-PACKAGE-VERSION   # forget the old entry, touch no files
dnf upgrade
dnf reinstall PACKAGE                 # for the ones still holding old files
```

One hiccup: Claude told me the upgrade would show a text console. It showed a black screen. The upgrade ran fine behind it.

At the end: 785 packages upgraded, a new kernel, no failed services, SELinux still switched on. It boots on the Surface and on the gaming PC.

## If your Linux stops booting

**Make a full image of the disk before you try to repair anything.** It turns every later step into something you can take back. Do not copy system files by hand without checking owner and label. And run big upgrades with the system disk plugged straight into the machine, not through a hub that is already busy.
