# Instrucciones del proyecto

- Consultar `CLI_README.md` para la arquitectura, los comandos y la integración de hardware.
- Preferencia permanente del usuario: desplegar las actualizaciones terminadas de esta aplicación en Firebase Hosting, proyecto **`study-do`**, después de validarlas, salvo que el usuario indique lo contrario.
- Usar `npm run deploy`, que fija explícitamente `--project study-do` y `--only hosting`. El destino público es `https://study-do.web.app`.
- Después de publicar una actualización terminada de CodeGO Industrial en `study-do`, sincronizar siempre su copia comercial con `node scripts/export-zolvek.cjs`; después, desde `../zolvek-mx`, ejecutar las validaciones indicadas en sus instrucciones y `npm run deploy`. Omitir esta segunda publicación sólo si el usuario lo indica expresamente.
- Verificar tanto `https://study-do.web.app` como `https://zolvek.com.mx/productos/codego-industrial/app/` y comunicar el resultado real de ambos despliegues. No publicar reglas, funciones ni sitios adicionales por defecto.

- Para cambios en la web comercial o el blog Zolvek, consulta `../zolvek-mx/AGENTS.md`, `CLI_README.md` y `BLOG_CLI.md`; esas fuentes y su despliegue comercial viven en ese repositorio.
