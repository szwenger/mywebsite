---
title: "Mein erster 3D-Drucker: eine gesperrte SD-Karte und ein ausgebüxtes Benchy"
date: 2026-12-21T21:01:00Z
cover: /posts/3d-printer-setup-cover.webp
tags: [3d-printing, hardware, ender-3]
---
Mein Creality Ender-3 V3 SE druckt inzwischen schön. Bis dahin habe ich anderthalb Stunden lang geglaubt, ich hätte ihn gebrickt, und mein erster Druck hat das Bett verlassen. Die zwei Lösungen sind klein: SD-Karte entsperren und die Betttemperatur prüfen.

## Die schönste Art von Problem

Den Drucker hat mir meine Frau zum Geburtstag geschenkt (beste Ehefrau). Ich wollte kleine Gadgets drucken, Sachen für den Haushalt und Teile für mein NAS und meinen PC.

Ich hatte mit einem schnellen Aufbau gerechnet, weil große Teile schon vormontiert sind. Nicht gerechnet hatte ich damit: Es liegt kein Filament bei. Weil der Drucker eine Überraschung war, hatte ich keins bestellt. Ich hatte also einen nagelneuen Drucker und nichts, womit ich drucken konnte.

## Aufbau

![Der aufgebaute Creality Ender-3 V3 SE: schwarzer Rahmen, Spulenhalter oben, Bildschirm rechts](/posts/3d-printer-setup-printer.webp)

Der Aufbau war einfach. Seltsam war nur das breite Flachbandkabel zum Druckkopf. Es an seinen Platz zu fummeln fühlte sich so falsch an, dass ich mir ein YouTube-Video angesehen habe, um sicherzugehen, dass das so gehört. Gehört es.

Das Bett-Leveling war ein Durchlauf der eingebauten Kalibrierung und hat funktioniert. Filament laden ging auch gut, sobald ich wusste, wie weit man es in den Druckkopf schieben muss.

## Die Firmware

Ohne Filament und mit viel Zeit habe ich Forenbeiträge gelesen. Viele Probleme darin endeten anscheinend mit „ein Firmware-Update hat es behoben“. Also habe ich auf die aktuelle Firmware von Creality, 1.1.0, aktualisiert, bevor ich überhaupt etwas gedruckt hatte. Sicher ist sicher.

Zuerst der Bildschirm: den offiziellen Download auf eine microSD-Karte entpacken, einstecken, fertig. Keine echten Probleme.

Dann das Mainboard, mit der großen SD-Karte. Der Drucker zeigte einen blauen Startbildschirm voller Punkte und blieb dort. 15 Minuten. 20 Minuten. Ich habe es mehrmals versucht, mit verschiedenen Namen für die Firmware-Datei. Nichts.

Dann fand ich einen Beitrag: Die mitgelieferte SD-Karte ist schreibgeschützt, und das Update muss auf sie schreiben. Auf der Karte steht nicht, welche Schalterstellung „gesperrt“ bedeutet, ich hatte also keine Ahnung.

Was funktioniert hat:

1. Den Sperrschalter an der SD-Karte in die andere Position schieben.
2. Die Firmware-Datei umbenennen (ich glaube, ich habe `firmware.bin` genommen) und als einzige Datei auf der Karte lassen.
3. Karte einstecken und den Drucker einschalten.

Das Update dauerte dann etwa 15 Sekunden. Das Bangen davor etwa anderthalb Stunden.

## Das erste Benchy

Das Filament kam an. Ich habe in Creality Print ein Benchy gestartet, das kleine Boot, das alle zuerst drucken, und bin fünf Minuten weggegangen.

![Misslungenes erstes Benchy: Der Rumpf ist gedruckt, die Kabine ist ein Knäuel aus losem blauem Filament](/posts/3d-printer-setup-benchy-failed.webp)

Als ich zurückkam, hatte sich das Boot vom Bett gelöst und lag darunter. Es von dort herauszuholen war der gruseligste Moment der ganzen Einrichtung.

Die Ursache: Das Profil hatte das Bett auf 30 °C gestellt. Das ist viel zu kalt, damit PLA haftet. Gefunden habe ich das, indem ich die Einstellungen durchgegangen bin und mit den Empfehlungen im Netz verglichen habe.

## Das zweite Benchy

Ich bin auf OrcaSlicer umgestiegen. Er hat fertige Profile für viele Filamentmarken, lässt sich viel leichter anpassen und ist deutlich angenehmer zu bedienen. Meine Einstellungen für SUNLU PLA+ sind jetzt 60 °C für das Bett und 210 bis 205 °C für die Düse.

![Gelungenes zweites Benchy aus blauem PLA mit intakter Kabine, Dach und Schornstein](/posts/3d-printer-setup-benchy-good.webp)

Schon der nächste Druck sah so aus. Ich war sehr zufrieden.

## Seitdem

Ich hatte etwas Layer Shifting auf der Y-Achse. Laut dem, was ich im Netz gelesen habe, war das bei diesem Drucker früher viel schlimmer, und ab und zu die eingebaute Kalibrierung und das Leveling neu laufen zu lassen hat es bei mir bisher behoben. Wenn ich mehr herausfinde, schreibe ich ein Update.

Falls du gerade denselben Drucker bekommen hast: **Nimm die Einstellungen, die zu deinem Filament gehören, und prüf die Betttemperatur, bevor du auf Drucken drückst.** Und leg den Schalter an der SD-Karte um.

Neben dem Drucker steht inzwischen auch ein Raspberry Pi 4 mit OctoPrint. Ich finde richtig gut, was daraus geworden ist, deshalb bekommt das einen eigenen Artikel.

*Die Fotos sind von mir, die Hintergründe wurden mit Gemini aufgeräumt.*
