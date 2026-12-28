# VAULT — prototipo local v1

## Qué incluye
- PWA instalable y caché offline tras la primera visita.
- Notas de texto almacenadas en IndexedDB.
- Cifrado AES-256-GCM de las notas.
- Clave de cifrado aleatoria protegida por contraseña maestra y por una clave de recuperación.
- Recuperación local mediante la clave generada al configurar el vault.

## Cómo probarlo en Windows
1. Instala Python 3 si no lo tienes.
2. Descomprime el ZIP.
3. Abre PowerShell en esta carpeta y ejecuta: `python -m http.server 8000`
4. Abre `http://localhost:8000` en Chrome o Edge.
5. Crea tu VAULT y guarda la clave de recuperación en un lugar seguro.
6. Para instalar: menú del navegador → Instalar aplicación.

## Android
Para instalar como PWA necesitas servir esta carpeta desde una dirección HTTPS accesible por el móvil. Una vez instalada y cargada por primera vez, la app puede abrirse sin conexión.

## Límites importantes de este prototipo
- La biometría todavía NO desbloquea el cifrado. Esta versión usa contraseña maestra o clave de recuperación. WebAuthn por sí solo autentica, pero no entrega una clave de cifrado; integrar desbloqueo biométrico real requiere soporte WebAuthn PRF o una app nativa y pruebas específicas.
- No hay sincronización entre dispositivos. Usa una transferencia segura solo después de implementar y probar exportación/importación cifrada; todavía no está incluida.
- Si pierdes tanto la contraseña como la clave de recuperación, los datos no se pueden recuperar.
- No guardes todavía credenciales críticas o de alto valor en este prototipo. Requiere revisión de seguridad, pruebas y exportación cifrada antes de uso real.
- La PWA debe servirse desde HTTPS o localhost; abrir `index.html` como archivo no activa las funciones criptográficas ni el service worker.
- No hay garantía de que el sistema operativo no conserve copias de seguridad del almacenamiento de la app.

## Seguridad
Las claves no se envían a ningún servidor. PBKDF2-HMAC-SHA-256 con 600.000 iteraciones deriva las claves de envoltura; AES-GCM cifra tanto la clave de datos como el contenido de las notas.
