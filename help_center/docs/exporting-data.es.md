# Exportar e Importar Datos

Race Coordinator 2 ofrece varias herramientas de **Exportación** e **Importación** para copias de seguridad, traslados a otro equipo, compartir configuraciones y guardar resultados de carrera.

!!! important "Cada exportación e importación está emparejada con su propia página"
    Los botones de Exportar e Importar en Race Coordinator 2 son **específicos de cada pantalla**. Un archivo exportado desde una pantalla solo puede importarse en esa misma pantalla o menú; por ejemplo, un `.zip` exportado desde **Configuración → Bases de datos** debe importarse en **Configuración → Bases de datos**, no desde **Archivo → Importar ajustes del navegador**.

---

## Referencia rápida: dónde está cada exportación e importación {: #quick-reference }

| Qué desea exportar / importar | Dónde encontrarlo | Formato | Qué incluye |
| :--- | :--- | :--- | :--- |
| **Base de datos completa** | **Configuración → Bases de datos** (barra del Gestor de bases de datos) | `.zip` | Base de datos SQLite y todos los recursos: pilotos, equipos, coches de slot, pistas (interfaces, pines, carriles), carreras, eventos, temporadas, diseños, imágenes/audio/rotaciones, carreras guardadas e historial. |
| **Ajustes del navegador** | **Archivo → Exportar ajustes del navegador** / **Archivo → Importar ajustes del navegador** | `racecoordinator_settings.json` | **Solo preferencias locales del navegador**: idioma, IP/puerto del servidor, transiciones, niveles de log, audio maestro y TTS, plantilla Excel personalizada, configuración demo, posiciones de ventanas e IDs seleccionados recientemente. **No incluye datos de la base de datos.** |
| **Configuración de una carrera** | **Preparación de carrera → Carrera** (barra del Editor de Carrera) | `.rccfg.zip` (importa también `.rccfg.json`) | Reglas, puntuación, combustible, Crash & Learn, banderas técnicas, imágenes y audio de un formato de carrera (sin pilotos ni historial). |
| **Paquete de carrera finalizada** | **Ver → Historial de carreras** (**Exportar paquete** / **Importar carrera**) o **Preparación de carrera → Temporadas** | `.rcpack` | Una edición finalizada con su configuración, vueltas/mangas, puntos de temporada y pilotos. |
| **Pilotos** | **Pilotos y coches → Pilotos** (barra del Editor de Pilotos) | `.zip`, `.csv`, `.xlsx`, `.json` | Nombres, apodos, etiquetas, avatares y audios personales. |
| **Coches de slot** | **Pilotos y coches → Coches de slot** (barra del Editor de Coches) | `.zip`, `.csv`, `.xlsx`, `.json` | Perfiles de coches, reglajes, campos propios e imágenes. |
| **Diseños de pantalla** | **Editar → Editor de diseños** *(requiere Modo Edición para importar)* | `.json` | Un diseño de pantalla (widgets, posiciones, estilos, fondo y anulaciones de audio). |
| **Conjuntos de rotación personalizados** | **Configuración de carrera → Rotaciones personalizadas** (barra de herramientas) | `.json` (importa también `.txt`) | Conjuntos de rotación de mangas o rotaciones individuales. |
| **Resultados e informes** | **Día de carrera → Archivo → Exportar**, Historial o **Ver → Explorador de clasificación** | `.csv`, `.xlsx`, `.pdf` | Resultados, tablas de vueltas y clasificaciones ELO. |
| **Sincronización ELO por USB** | **Ver → Explorador de clasificación** → Sincronización del club | `.rcelo.json` | Carreras pendientes para sincronizar el ranking ELO sin conexión entre ordenadores del club. |

---

## Copia de la base de datos vs. Archivo → Exportar ajustes del navegador {: #database-vs-settings }

Una confusión frecuente es creer que **Archivo → Exportar ajustes del navegador / Importar ajustes del navegador** guarda la base de datos completa:

### Qué hacen `Archivo → Exportar ajustes del navegador` y `Archivo → Importar ajustes del navegador`

**Archivo → Exportar ajustes del navegador** guarda únicamente las **preferencias locales del navegador** (`localStorage`) en un archivo `racecoordinator_settings.json`. **Archivo → Importar ajustes del navegador** carga ese archivo `.json` en el navegador y recarga la página.

Incluye: idioma, IP/puerto del servidor, transiciones de página, niveles de log, volumen maestro y parámetros de voz TTS, plantilla Excel personalizada, configuración de carrera demo, posiciones de ventanas guardadas e IDs de la última carrera/pilotos/diseños seleccionados.

**No** incluye: pistas, interfaces ni pines, pilotos, equipos, coches de slot, carreras, eventos, temporadas, diseños de pantalla, recursos de audio/imagen ni historial de carreras.

> [!WARNING]
> Importar `racecoordinator_settings.json` en un PC nuevo **no** restaurará sus pistas, pilotos, coches, carreras, diseños ni historial. Para eso debe usar **Configuración → Bases de datos**.

### Qué hace **Configuración → Bases de datos** (Exportar / Importar base de datos)

**Exportar base de datos** genera un `.zip` portátil con la base de datos SQLite y todos sus archivos multimedia. Importar ese `.zip` en otro ordenador restaura todos sus datos de competición. Consulte [Gestor de bases de datos](database-manager.es.md#import-and-export).

---

## Trasladar Race Coordinator 2 a otro PC {: #moving-to-new-pc }

1. **En el PC antiguo — Exporte la base de datos**: Abra **Configuración → Bases de datos**, seleccione su base, pulse **Exportar base de datos** (<span class="material-icons" style="vertical-align: middle;">file_download</span>) y guarde el `.zip`.
2. **Opcional — Exporte los ajustes del navegador**: Pulse **Archivo → Exportar ajustes del navegador** para guardar `racecoordinator_settings.json`.
3. **Copie los archivos** al equipo nuevo.
4. **En el PC nuevo — Importe la base de datos**: Abra Race Coordinator 2, vaya a **Configuración → Bases de datos**, pulse **Importar base de datos** (<span class="material-icons" style="vertical-align: middle;">file_upload</span>), elija el `.zip`, escriba un nombre y pulse **OK**. Asegúrese de que quede marcada como **Activa** (o pulse **Usar base de datos**).
5. **Opcional — Importe los ajustes del navegador**: Pulse **Archivo → Importar ajustes del navegador** y seleccione `racecoordinator_settings.json`.
6. **Compruebe el hardware**: En **Preparación de carrera → Pistas**, verifique el **Puerto COM** de su interfaz, ya que suele cambiar en otro equipo.

---

## Exportar resultados de carrera (CSV, Excel, PDF) {: #exporting-results }

En la pantalla de carrera, abra **Archivo → Exportar** para elegir **Exportar a CSV**, **Exportar a Excel** (personalizable en **Editar → Personalizar UI → Plantilla de Excel**; véase [Personalizar Exportación XLS](custom-xls-export.es.md)) o **Exportar a PDF**. Para carreras pasadas, abra **Ver → Historial de carreras**.
