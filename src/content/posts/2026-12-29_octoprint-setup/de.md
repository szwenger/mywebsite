---
title: "OctoPrint an meinem Ender-3 V3 SE und alles, was ich drumherum gebaut habe"
date: 2026-12-29T18:56:00Z
cover: /posts/octoprint-setup-cover.webp
tags: [3d-printing, octoprint, raspberry-pi, ender-3]
---
Wenn du einen Creality Ender-3 V3 SE hast und aus der Ferne drucken und mehr einstellen willst, ohne eine andere Firmware auf den Drucker zu flashen: **Nimm OctoPrint.** Es läuft auf einem Raspberry Pi 4 B (4 GB) am Drucker, und ich schicke, plane und beobachte Drucke vom PC oder vom Handy aus.

![Der Ender-3 V3 SE mit gedruckten Seitenfächern, LED-Lichtleiste und Webcam über dem Bildschirm](/posts/octoprint-setup-printer.webp)

## Warum

Ich wollte Drucke direkt vom PC aus schicken und dort auch Dinge einstellen. OctoPrint zusammen mit der OctoPod-App macht genau das, und die Bedienung ist sehr angenehm.

## Der langsame Pi, der gar nicht langsam war

Ich habe das OctoPi-Image mit dem Raspberry Pi Imager installiert. Erst dachte ich, der Pi sei tot, weil OctoPrint nicht erreichbar war. Nach langem Warten war es dann da, und ich habe es so benutzt.

Alles blieb langsam: SSH-Befehle, Modelle hochladen, G-Code hochladen. Viel später musste ich den Pi ausschalten, um den Drucker auseinanderzunehmen, und da kam mir der Verdacht mit der SD-Karte. Es war eine alte 32-GB-Karte aus meinem Haufen sehr alter Karten. Ich habe in einem Laden vor Ort eine neue 64-GB-microSD-Karte gekauft, sie geflasht und meine alten Einstellungen mit Claude Code umgezogen. Jetzt läuft alles butterweich.

Das herauszufinden hat mir am meisten Spaß gemacht. Eine Fehlersuche, die aufgeht, ist das beste Gefühl.

## Was dazugekommen ist

Das Licht und die Trockenbox sind gekauft, der Kabelschlauch auch. Den Rest habe ich gedruckt.

- **Pi-Gehäuse und Bildschirmhalter** ([Modell](https://www.printables.com/model/1270900-raspberry-pi-4-case-for-ender-3-v3-se)): Der Pi sitzt unter dem Bildschirm, versteckt, aber nah am Drucker.
- **Bildschirmabdeckung** ([Modell](https://makerworld.com/en/models/1374972-ender-3-v3-se-ke-color-display-screen-cover#profileId-1422396), mit 97 % Skalierung gedruckt): Beim Drucken mit OctoPrint zeigt der Bildschirm des Druckers nichts Nützliches, also verstecke ich ihn.
- **Kabelschlauch**: ein einfacher gewebter, um das Kabelgewirr, das aus dem Pi kommt.
- **LED-Lichtleiste**: damit ich den Druck auch im Dunkeln sehe, ohne das Zimmerlicht anzulassen. Ihr Kabel läuft, wie in der Anleitung, durch eine der senkrechten Stützen in den Sockel und hängt direkt an der Hauptstromversorgung. Dafür musste ich den Drucker mehr oder weniger zerlegen. Jetzt geht das Licht mit dem Drucker an, was sehr praktisch ist, wenn ich aus der Ferne einen Druck starte.
- **Webcam-Halter** ([Halterung](https://www.printables.com/model/601492-ender-3-v3-se-camera-mount), [Schraube](https://www.printables.com/model/55771-tripod-screw)): hält eine Logitech C615, so kann ich nach dem Druck schauen, ohne davorzustehen.
- **Seitliche Fächer** links und rechts vom Bett ([Modell](https://www.printables.com/model/770857-ender-3-v3-se-ke-storage-box-with-sliding-lid)): für Sachen, die ich selten brauche, die aber zum Drucker gehören, wie Ersatzteile und Schmiermittel.
- **SUNLU S1 Plus Trockenbox**: Sie war beim Kauf die günstigste, ich kann direkt aus ihr drucken, und mit SUNLU-Filament hatte ich gute Erfahrungen. PETG trockne ich bei 55 °C mindestens 8 Stunden, meistens über Nacht, und am nächsten Tag trocknet es während des Drucks weiter.
- **Filamentführungen** von der Trockenbox zum Druckkopf ([rechte Seite](https://makerworld.com/en/models/2411564-ender-3-v3-se-right-hand-filament-guide#profileId-2644129), [oben](https://makerworld.com/en/models/2411601-ender-3-v3-se-top-filament-guide-centre#profileId-2644170), [Rolle](https://www.printables.com/model/876505-creality-ender-3-v3-se-filament-guide-roller)): Der normale Spulenhalter funktioniert weiterhin, wenn ich ihn nutzen will.

![Der Drucker druckt aus der SUNLU-Trockenbox daneben, das Filament läuft oben über den Rahmen](/posts/octoprint-setup-drybox.webp)

Der Aufbau mit der Trockenbox hat enorm viel gebracht. PETG drucke ich jetzt ohne Stringing, und das war am Anfang meine größte Hürde damit.

## Plugins

![OctoPrint-Dashboard während eines PETG-Drucks: Temperaturen, Fortschritt, Webcam und Temperaturkurve](/posts/octoprint-setup-dashboard.webp)

- **Print Scheduler**: ein Muss, siehe unten.
- **Dashboard**, **UI Customizer**, **Slicer Thumbnails**, **PrintTimeGenius**: eine schönere Oberfläche und bessere Zeitschätzungen.
- **OctoPod**: für die App.
- **Camera Settings**: Meine Webcam kam anfangs mit dem starken Licht von oben nicht gut zurecht.
- **PSU Control**: schaltet den Drucker, siehe unten.
- **Preheat Button**.
- **Calibration Tools**: Damit habe ich noch nicht viel gespielt, habe es aber vor.

## Den Drucker ein- und ausschalten

Der Drucker hängt an einer smarten Steckdose auf Tuya-Basis (eine Teckin SP22). PSU Control spricht nicht direkt mit ihr, sondern ruft ein kleines Python-Skript auf dem Pi auf, das die Steckdose mit der Bibliothek tinytuya ein- und ausschaltet und ihren Zustand ausliest. Nervig war nur, an den Schlüssel der Steckdose dafür zu kommen: Das ging über die Smart-Life-App und das Einrichten des Tuya-Webzugangs.

Was ich davon habe:

- Ich kann den Drucker von überall einschalten.
- Ist er aus, wenn ein geplanter Druck ansteht, wird er vorher eingeschaltet.
- Nach 30 Minuten Leerlauf schaltet er sich aus, sobald Düse und Bett beide unter 50 °C sind.

PSU Control wartet nach dem Einschalten 15 Sekunden und verbindet sich dann mit dem Drucker. Das passiert nur, wenn die Steckdose über PSU Control geschaltet wird, deshalb läuft auch der geplante Start darüber und nicht direkt an die Steckdose.

## So läuft ein Druck heute ab

1. Ein Modell von MakerWorld, Printables oder Thingiverse holen oder in Blender selbst bauen.
2. STL oder 3MF in OrcaSlicer öffnen. Dorthin bin ich von Creality Print gewechselt.
3. Druckerprofil wählen, Stützen prüfen, ausrichten, slicen.
4. Direkt drucken oder den G-Code speichern und in OctoPrint hochladen, um ihn zu starten oder zu planen.

Ich habe ein zweites Druckerprofil namens Night Mode. Es begrenzt X und Y auf 500 mm/s² und 100 mm/s. Die Drucke sind leiser, und starken Layer-Versatz auf der Y-Achse hatte ich damit noch nicht. Mit dem schnelleren Standardprofil kommt er noch manchmal vor. Mit dem Print Scheduler kann ich einen langen Druck morgens starten und den ganzen Tag laufen lassen, damit sich meine Nachbarn nicht ärgern.

Von unterwegs erreiche ich OctoPrint über Tailscale, das auf dem Pi installiert ist.

Dass man am Anfang hauptsächlich Upgrades für den Drucker selbst druckt, ist wohl normal.

*Die Fotos sind von mir, die Hintergründe wurden mit KI bereinigt.*
