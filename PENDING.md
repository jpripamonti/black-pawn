# Pendientes

- [ ] Hallazgos conocidos sin corregir: ver `docs/KNOWN_ISSUES.md`.
- [ ] App Store (la ficha está en `docs/APP_STORE.md`): publicar. Apple puede rechazar apps que parecen una web empaquetada (regla 4.2): las notas del revisor ya explican que todo corre en el teléfono.
- [ ] Nombre «Black Pawn»: en Estados Unidos hay una marca registrada «Black Pawn Game» (n.º 6890837, 2022), solo para ropa. No se encontró ninguna para ajedrez o software, pero no se revisaron todos los nombres parecidos. No vender ropa con el nombre sin consultarlo.
- [ ] El proyecto de Google Cloud, la dirección web y el identificador de la app de iPhone siguen con el nombre anterior; el identificador ya no se puede cambiar después de publicar.
- [ ] iCloud en la app: el contenedor `iCloud.io.github.jpripamonti.ludusscaccorum` ya existe (creado el 25/12/2026). Falta probar en un iPhone real que guarde, que otro dispositivo lo reciba y que vuelva tras reinstalar. Se enciende con `LUDUS_ICLOUD=YES` (`docs/IOS_APP.md`).
- [ ] Google Drive en la app: falta crear el cliente de iOS en Google Cloud y poner su id en `googleIosClientId` (`docs/GOOGLE_SIGNIN.md`, paso 7).
- [ ] Un perfil vinculado a una cuenta de Google no se puede pasar a otra cuenta sin entrar antes en la primera: decidir si se agrega «pasarlo a esta cuenta».
- [ ] Con la pregunta de salir de una partida abierta, un segundo Atrás no la cancela (`showConfirmModal` en `app.js`).
- [ ] Unión Europea: la cuenta de Apple quedó declarada «no comerciante» el 25/12/2026. Antes de publicar una app paga en la misma cuenta: pasar la cuenta a comerciante (Business > Compliance > Digital Services Act) y dejar Black Pawn como no comerciante (App Compliance).
- [ ] Modo sin conexión: probarlo en un iPhone real con el modo avión puesto (en el simulador no se puede cortar la red).
- [ ] Botón «Opinar»: probar en un iPhone real que el correo salga con el audio y la captura adjuntos, y que se escuche y se vea al recibirlo (el simulador no tiene Mail).
- [ ] App Store, antes de enviar: la compilación 9 está elegida en la ficha, pero hay que cambiarla por la 10 (muestra «Abriendo Black Pawn…» mientras abre) o una posterior; falta, si se quiere, una captura de «Aperturas»; ponerle una etiqueta, confirmar que iCloud guarda en un iPhone real y el visto bueno del dueño para mandarla a revisión.
- [ ] Teoría de aperturas, si se quieren más líneas: respuestas comunes a nivel de club que siguen sin línea propia. Con negras: 3.Bc4 contra la Siciliana con 2...d6, 2.Nc3 contra la Caro-Kann, 3.c4 contra 2...Nf6 en la Escandinava, 4.d3 en la Italiana con 3...Nf6. Con blancas: 2...d6 en el Gambito de Rey, 3...Bc5 en los Cuatro Caballos, 2...Nc6 en la Siciliana con 2.c3.
- [ ] App de Android (`docs/ANDROID_APP.md`): probarla en un teléfono real (enviar «Opinar» desde Gmail con una cuenta, vibración, velocidad del motor) y en un Android viejo; hasta ahora solo se probó en un emulador con Android 16.
- [ ] App de Android: entre el logo de arranque y la primera pantalla queda un momento en blanco; en el iPhone ya se cubre con «Abriendo Black Pawn…».
- [ ] Google Play, antes de publicar: abrir la cuenta de desarrollador (25 dólares; una cuenta personal nueva exige 12 personas probando 14 días seguidos), crear la clave que firma la app y guardarla fuera del repositorio, y armar la ficha, la declaración de datos y las capturas.
- [ ] Google Drive en la app de Android: no se ofrece; haría falta el inicio de sesión nativo de Google. El progreso ya vuelve con la copia de seguridad de Android.
- [ ] Primera actualización de la app de iPhone: tabla de posiciones con Game Center (puntos, rachas y tabla semanal; aparecer es una elección de cada persona). Los perfiles públicos con la evolución de cada uno se evalúan después, si la gente usa la tabla.
