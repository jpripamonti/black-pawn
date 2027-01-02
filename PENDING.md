# Pendientes

- [ ] Hallazgos conocidos sin corregir: ver `docs/KNOWN_ISSUES.md`.
- [ ] Nombre «Black Pawn»: en Estados Unidos hay una marca registrada «Black Pawn Game» (n.º 6890837, 2022), solo para ropa. No se encontró ninguna para ajedrez o software, pero no se revisaron todos los nombres parecidos. No vender ropa con el nombre sin consultarlo.
- [ ] El proyecto de Google Cloud, la dirección web y el identificador de la app de iPhone siguen con el nombre anterior; el identificador ya no se puede cambiar después de publicar.
- [ ] iCloud en la app: el contenedor `iCloud.io.github.jpripamonti.ludusscaccorum` ya existe (creado el 25/12/2026). En un iPhone real guarda y vuelve tras reinstalar (27/12/2026); falta probar que otro dispositivo lo reciba. Se enciende con `LUDUS_ICLOUD=YES` (`docs/IOS_APP.md`).
- [ ] Google Drive en la app: falta crear el cliente de iOS en Google Cloud y poner su id en `googleIosClientId` (`docs/GOOGLE_SIGNIN.md`, paso 7).
- [ ] Un perfil vinculado a una cuenta de Google no se puede pasar a otra cuenta sin entrar antes en la primera: decidir si se agrega «pasarlo a esta cuenta».
- [ ] Con la pregunta de salir de una partida abierta, un segundo Atrás no la cancela (`showConfirmModal` en `app.js`).
- [ ] Unión Europea: la cuenta de Apple quedó declarada «no comerciante» el 25/12/2026. Antes de publicar una app paga en la misma cuenta: pasar la cuenta a comerciante (Business > Compliance > Digital Services Act) y dejar Black Pawn como no comerciante (App Compliance).
- [ ] App de iPhone 1.1, compilación 14 (con el desafío diario y la bienvenida nuevos; reemplaza a la 13): archivada el 2027-01-02 en este Mac (Xcode > Window > Organizer), probada solo en el simulador. Falta: probarla en el iPhone y subirla (la 1.0 está publicada desde el 2026-12-30) y enviarla a revisión. Game Center no entra en esta versión.
- [ ] Teoría de aperturas, si se quieren más líneas: respuestas comunes a nivel de club que siguen sin línea propia. Con negras: 3.Bc4 contra la Siciliana con 2...d6, 2.Nc3 contra la Caro-Kann, 3.c4 contra 2...Nf6 en la Escandinava, 4.d3 en la Italiana con 3...Nf6. Con blancas: 2...d6 en el Gambito de Rey, 3...Bc5 en los Cuatro Caballos, 2...Nc6 en la Siciliana con 2.c3.
- [ ] App de Android (`docs/ANDROID_APP.md`): probarla en un teléfono real (enviar «Opinar» desde Gmail con una cuenta, vibración, velocidad del motor, y que no se repitan partes de la pantalla: pasó una vez en el emulador, con una pantalla muy baja) y en un Android viejo; hasta ahora solo se probó en un emulador con Android 16.
- [ ] Google Play (`docs/GOOGLE_PLAY.md`): falta que el dueño apruebe textos, imágenes y respuestas de los formularios; abrir la cuenta de desarrollador (25 dólares; una cuenta personal nueva exige 12 personas probando 14 días seguidos); y crear la clave que firma la app y guardarla fuera del repositorio.
- [ ] Google Drive en la app de Android: no se ofrece; haría falta el inicio de sesión nativo de Google. El progreso ya vuelve con la copia de seguridad de Android.
- [ ] Próxima actualización de la app de iPhone, después de la 1.1: tabla de posiciones con Game Center (puntos, rachas y tabla semanal; aparecer es una elección de cada persona). Los perfiles públicos con la evolución de cada uno se evalúan después, si la gente usa la tabla.
- [ ] Idiomas nuevos (portugués de Brasil, francés, alemán, italiano, ruso; `docs/TRANSLATIONS.md`): los tradujo y revisó una IA. Falta que un ajedrecista nativo lea cada uno, el ruso primero.
- [ ] Idiomas nuevos en las tiendas: llegan al iPhone con la primera actualización; falta traducir la ficha del App Store y la de Google Play, con el visto bueno del dueño.
- [ ] Desafío diario (`docs/DAILY_DATA.md`): falta confirmar que la cuenta «ReyEnigma» de Chess.com es la oficial.
- [ ] La etiqueta `ios-1.0` apunta a una compilación anterior (`786ef19`, 25/12/2026); la enviada a Apple fue la 11 (commit `3c25e6c`). Con el visto bueno del dueño, etiquetar ese commit.
