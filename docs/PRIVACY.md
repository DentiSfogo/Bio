# BIO – Datenschutz im Prototyp

Stand: 3. Dezember 2026. Gilt für die Laufzeit des hier geprüften, generischen Browser-Prototyps, nicht für die Bedingungen von KI-Diensten während der Entwicklung.

- Spielstand, Lernfortschritt und Einstellungen werden im lokalen Browserspeicher (localStorage) gespeichert.
- Der Simulator verwendet regelbasierte Logik; in der Laufzeit ist kein KI-Training implementiert und es gibt keine API zur Übermittlung von Lernständen an ein KI-Modell.
- Online werden statische Dateien (einschliesslich vorbereiteter Sprachclips) vom Host geladen. Der Host kann technische Zugriffsprotokolle führen. Offline-Build: eingebettete Assets.
- Die Sprachsynthese als Fallback darf nur Stimmen mit localService === true nutzen. Ohne solche Stimme bleiben Texte sichtbar.
- Keine echte Mitarbeitenden-, SOP-, Batch- oder Anlagendaten in den öffentlichen Prototyp eingeben. Eine zukünftige interne Installation benötigt Freigabe, Datenschutz-/IT-Sicherheitsprüfung und vertragliche Regelung externer Entwicklungsdienste. Keine produktive Authentifizierung oder GMP-Qualifizierung.

Quellen im Repository: sim/game.js, sim/progress.js, sim/lesson.js, sim/gta.js, sim/corp.js, sim/voices.js, build.js.
