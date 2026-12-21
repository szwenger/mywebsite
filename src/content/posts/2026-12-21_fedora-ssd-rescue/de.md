---
title: "Meine Fedora-SSD nach einem eingefrorenen Upgrade gerettet"
date: 2026-12-21T21:46:00Z
cover: /posts/fedora-ssd-rescue-cover.webp
tags: [linux, fedora, recovery]
---
Mein tragbares Fedora läuft wieder, und alle Dateien sind noch da. Kaputt ging es durch ein erzwungenes Ausschalten, zurück kam es durch zwei getrennte Reparaturen: drei Dateien mit falschem Besitzer und Label und ein nur halb durchgeführtes Upgrade.

## Warum Linux auf einer externen SSD

Ich wollte ein Linux, das zwischen meinem Gaming-PC und meinem Surface Laptop 4 wechselt, ohne dass ich etwas synchronisieren muss. Eine 500-GB-SSD von SanDisk mit Fedora 44 macht genau das. Darauf liegen meine Uni-Dateien und mein komplett angepasstes Setup.

## Wie es kaputtging

Ich arbeitete an einem Uni-Projekt. Die SSD und ein externer Monitor hingen an einem UGREEN-Hub, und ich startete `dnf upgrade`. Das war offenbar zu viel: Das System fror ein, und ich habe es hart ausgeschaltet.

![Kernel-Panic-Bildschirm: attempted to kill init, Exit-Code 0x00007f00, mit großem QR-Code](/posts/fedora-ssd-rescue-cover.webp)

Dann kam das hier, der schlimmste Moment der Geschichte. (Das Bild ist aus meinem Handyfoto nachgebaut. Den QR-Code habe ich ersetzt, weil der echte Hardwareadressen enthält.)

Das Scannen hat ins Nichts geführt. Viel später haben wir ihn aus dem Foto dekodiert: Er enthält das Kernel-Log. Die Panic trat beim Herunterfahren auf, und Exit-Code 127 heißt, dass ein Programm nicht ausgeführt werden konnte, hier weil eine Systembibliothek fehlte.

Eine erste Fehlersuche mit Claude Code, mit viel Hin und Her, hat mir kein funktionierendes System gebracht.

## Die Rettung

Monate später habe ich es noch einmal mit Claude Code versucht, mit einer Regel: Es gehen keine Daten verloren.

<div class="diagram"><svg viewBox="0 0 750 120" role="img" aria-label="Vier Schritte: Abbild erstellen, nur lesend untersuchen, drei Dateien reparieren, Upgrade abschließen"><defs><marker id="fa" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path class="ah" d="M0 0L8 4L0 8z"/></marker></defs><rect class="n" x="10" y="40" width="160" height="58" rx="10"/><text class="t" x="90" y="66" text-anchor="middle">Komplettabbild</text><text class="s" x="90" y="84" text-anchor="middle">87 GB Backup</text><circle class="b" cx="90" cy="40" r="10"/><text class="bn" x="90" y="44" text-anchor="middle">1</text><path class="l" d="M170 69H198" marker-end="url(#fa)"/><rect class="n" x="200" y="40" width="160" height="58" rx="10"/><text class="t" x="280" y="66" text-anchor="middle">Diagnose</text><text class="s" x="280" y="84" text-anchor="middle">nur lesend</text><circle class="b" cx="280" cy="40" r="10"/><text class="bn" x="280" y="44" text-anchor="middle">2</text><path class="l" d="M360 69H388" marker-end="url(#fa)"/><rect class="n" x="390" y="40" width="160" height="58" rx="10"/><text class="t" x="470" y="66" text-anchor="middle">3 Dateien</text><text class="s" x="470" y="84" text-anchor="middle">Besitzer und Label</text><circle class="b" cx="470" cy="40" r="10"/><text class="bn" x="470" y="44" text-anchor="middle">3</text><path class="l" d="M550 69H578" marker-end="url(#fa)"/><rect class="n" x="580" y="40" width="160" height="58" rx="10"/><text class="t" x="660" y="66" text-anchor="middle">Upgrade fertig</text><text class="s" x="660" y="84" text-anchor="middle">Datenbank, Dateien</text><circle class="b" cx="660" cy="40" r="10"/><text class="bn" x="660" y="44" text-anchor="middle">4</text></svg></div>
<p class="caption">Jeder Schritt ließ sich zurücknehmen.</p>

**1. Zuerst ein Abbild.** Bevor irgendetwas die SSD verändert hat, haben wir die ganze Platte als Abbild auf den PC kopiert. Die Hauptpartition dauerte 16 Minuten, das Prüfen der Kopie weitere 21.

**2. Anschauen, nicht anfassen.** Die SSD war unter Windows in WSL2 nur lesend eingehängt.

```bash
dnf history info 80   # the transaction that never finished
rpm -Va               # which files differ from what the database expects
ls -Z /usr/lib64/systemd/libsystemd-shared-*   # owner and SELinux label
```

**3. Die Boot-Reparatur.** Bei der ersten Fehlersuche waren drei Bibliotheken von Hand auf die SSD kopiert worden. Sie gehörten einem normalen Benutzer und trugen das SELinux-Label einer temporären Datei. Eine davon braucht schon der allererste Prozess beim Start, und SELinux lässt ihn keine temporäre Datei laden.

```bash
chown -h root:root FILE
chcon -h system_u:object_r:lib_t:s0 FILE
```

Fünf Dateien und Links, ein paar Sekunden Arbeit. Der nächste Start kam bis zum Anmeldebildschirm. Das war der beste Moment.

**4. Das Upgrade abschließen.** Das Upgrade hatte 842 Einträge und wurde nie fertig. Bei rund hundert Paketen sagte die Datenbank „neu“, während auf der Platte noch die alten Dateien lagen. Also: Snapshot anlegen, die veralteten Einträge entfernen, das Upgrade erneut ausführen und alles neu installieren, was noch alt war.

```bash
rpm -e --justdb OLD-PACKAGE-VERSION   # forget the old entry, touch no files
dnf upgrade
dnf reinstall PACKAGE                 # for the ones still holding old files
```

Ein Haken: Claude hatte mir gesagt, während des Upgrades sei eine Textkonsole zu sehen. Zu sehen war ein schwarzer Bildschirm. Dahinter lief das Upgrade problemlos.

Am Ende: 785 Pakete aktualisiert, ein neuer Kernel, keine fehlgeschlagenen Dienste, SELinux weiterhin aktiv. Es startet auf dem Surface und auf dem Gaming-PC.

## Wenn dein Linux nicht mehr startet

**Mach ein vollständiges Abbild der Platte, bevor du irgendetwas reparierst.** Damit lässt sich jeder spätere Schritt zurücknehmen. Kopiere keine Systemdateien von Hand, ohne Besitzer und Label zu prüfen. Und führe große Upgrades mit der Systemplatte direkt am Rechner aus, nicht über einen ohnehin ausgelasteten Hub.
