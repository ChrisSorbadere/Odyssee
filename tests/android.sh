#!/bin/bash
# Essais sur émulateur : mise à jour par-dessus la version publiée, données, fuseau, redémarrage.
set -x
P=io.github.chrissorbadere.odyssee; O=/tmp/essais; mkdir -p $O; : > $O/tests.txt
voir() { adb exec-out screencap -p > $O/$1.png; }
toucher() { # touche l'élément qui porte ce texte
  for i in 1 2 3 4 5 6; do adb shell uiautomator dump /sdcard/v.xml >/dev/null; adb pull /sdcard/v.xml /tmp/v.xml >/dev/null
    XY=$(python3 -c "
import re,sys
for n in re.findall(r'<node[^>]*>',open('/tmp/v.xml',encoding='utf8').read()):
    if sys.argv[1] in n:
        a=list(map(int,re.search(r'bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',n).groups())); print((a[0]+a[2])//2,(a[1]+a[3])//2); break" "$1")
    [ -n "$XY" ] && { adb shell input tap $XY; return 0; }; sleep 3; done; echo "introuvable : $1"; return 1; }
adb shell settings put global hide_error_dialogs 1; adb shell settings put global stay_on_while_plugged_in 3
adb shell settings put global auto_time_zone 0; adb shell cmd alarm set-timezone Europe/Madrid
if [ "$ESSAI" = maj ]; then
  # après publication : l'ancienne appli installée se met à jour toute seule, sans APK
  # hors ligne d'abord : sinon la mise à jour s'applique avant que les voyages d'exemple soient ajoutés
  adb shell svc wifi disable; adb shell svc data disable; sleep 5
  adb install /tmp/ancien.apk; adb shell am start -W -n $P/.MainActivity; sleep 15
  present() { adb shell uiautomator dump /sdcard/v.xml >/dev/null; adb pull /sdcard/v.xml /tmp/v.xml >/dev/null; grep -q "$1" /tmp/v.xml; }
  for i in 1 2 3 4; do present "Voir un exemple" && toucher "Voir un exemple"; sleep 5; present "Prochain départ" && break; done
  present "Prochain départ" && echo "avant : voyages présents" > $O/tests.txt || { echo "essai non valable : voyages non ajoutés"; voir maj1; exit 1; }
  toucher "Voyages"; sleep 2; voir maj1
  adb shell input keyevent HOME; sleep 5; adb shell svc wifi enable; adb shell svc data enable; sleep 15
  # la relance qui suit aussitôt un arrêt forcé peut être ignorée : attendre, puis rouvrir et vérifier que l'appli est devant
  adb shell am force-stop $P; sleep 8; adb logcat -c; adb shell am start -W -n $P/.MainActivity; sleep 45; adb shell dumpsys activity activities | grep -m1 topResumed >> $O/tests.txt; voir maj2; present "Prochain départ" && echo "après : voyages présents" >> $O/tests.txt
  toucher "Voyages"; sleep 2; voir maj3; toucher "Athènes"; sleep 3; toucher "Préparatifs"; sleep 2; voir maj4
  adb shell am force-stop $P; sleep 8; adb shell am start -W -n $P/.MainActivity; sleep 12; toucher "Voyages"; sleep 2; for i in 1 2 3 4; do adb shell input swipe 500 1800 500 500 200; sleep 1; done; voir maj5; adb shell dumpsys activity activities | grep -m1 topResumed >> $O/tests.txt
  adb logcat -d | grep -iE "LiveUpdate|chromium.*(Uncaught|Error)|FATAL|Process: $P|am_crash" | tail -40 > $O/logcat.txt
  grep -q "après : voyages présents" $O/tests.txt; exit $?
fi
# 1. APK publié signé, puis le nouvel APK signé par-dessus
adb install /tmp/ancien.apk; adb shell am start -n $P/.MainActivity; sleep 8; toucher "Voir un exemple"; sleep 3; voir 1-ancien
adb install -r /tmp/nouveau.apk | tee $O/maj.txt; adb shell am start -n $P/.MainActivity; sleep 12; voir 2-nouveau
adb uninstall $P
# 2. mêmes versions en mode essai : contenu vérifié en détail
adb install /tmp/ancien-debug.apk; adb install /tmp/test.apk; adb shell pm grant $P android.permission.POST_NOTIFICATIONS
t() { adb shell am instrument -w -e class $P.OdysseeTest#$1 $P.test/androidx.test.runner.AndroidJUnitRunner | tee -a $O/tests.txt; }
t a_ancienne
adb install -r /tmp/nouveau-debug.apk; adb shell pm grant $P android.permission.POST_NOTIFICATIONS
t b_nouvelle; t c_madrid
sleep 8 # la fin d'un essai arrête l'appli : attendre avant de la rouvrir
adb logcat -c; adb shell am start -W -n $P/.MainActivity | tee $O/ouverture.txt; sleep 10; voir 3-carte; toucher "Voyages"; sleep 2; toucher "Voyage test"; sleep 3; voir 4-fiche
adb logcat -d | grep -iE "FATAL|chromium.*(Uncaught|Error)|am_crash|Force stopping $P|Process: $P" | head -30 > $O/plantages.txt
adb shell dumpsys activity activities | grep -m2 -iE "topResumed" >> $O/ouverture.txt
adb shell input keyevent BACK; sleep 1; adb shell input keyevent BACK; sleep 1; voir 5-retour
adb shell input keyevent HOME; sleep 2; adb shell am kill $P
adb shell cmd alarm set-timezone America/Martinique; sleep 12
adb shell dumpsys alarm | grep -A3 "$P" | grep -iE "origWhen|when=" | sort -u | head > $O/alarmes.txt
t d_martinique
adb shell cmd alarm set-timezone Europe/Madrid; sleep 5
t e_bientot
adb shell am kill $P; adb reboot; adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done
OKN=non; for i in $(seq 1 60); do adb shell dumpsys notification --noredact | grep -q "Valise · Voyage test" && { OKN=oui; break; }; sleep 8; done
echo "notification après redémarrage : $OKN" | tee -a $O/tests.txt
adb shell cmd statusbar expand-notifications; sleep 2; voir 6-notification
adb logcat -d | grep -iE "Odyssee|chromium.*(Uncaught|Error)|AndroidRuntime" | tail -60 > $O/logcat.txt
grep -E "OK \(|FAILURES|Error|expected|notification après|at io.github" $O/tests.txt $O/maj.txt | head -30 | while IFS= read -r l; do echo "::notice::$l"; done
[ "$(grep -c 'OK (1 test)' $O/tests.txt)" = 5 ] && [ $OKN = oui ] && grep -q Success $O/maj.txt
