# Versiones, Canales y Actualizaciones

Race Coordinator 2 (RC2) utiliza niveles de lanzamiento bien definidos para que siempre sepas qué tan recientes son los cambios de una versión y cuánto se ha probado. Esta guía explica qué significan las versiones **Alpha**, **Beta** y **Oficial**, cómo funcionan las actualizaciones y degradaciones (downgrades), y las recomendaciones para los usuarios.

---

## Ciclo de Versiones y Niveles de Estabilidad {: #release-lifecycle }

Todo cambio en Race Coordinator 2 sigue una progresión desde el desarrollo activo hasta la versión final:

```text
Compilaciones Alpha (desarrollo activo diario)
   └─► Versiones Beta (funciones completas, solo corrección de errores)
          └─► Versiones Oficiales (listas para producción, solo parches seguros)
```

### 🔵 Compilaciones Alpha (`vX.Y.Z-alpha.YYYYMMDD` / `vX.Y.Z-alpha.<hash>`)
Todos los cambios de código comienzan en una compilación **Alpha**.
- **Contenido**: Las últimas funciones, adelantos de lo que viene y cambios activos.
- **Estabilidad**: Pueden cambiar considerablemente de un día a otro. Aunque procuramos mantenerlas utilizables, pueden surgir regresiones o funciones a medio terminar.
- **Para quién**: Entusiastas, colaboradores o pruebas fuera de jornadas de carrera críticas.

### 🟡 Versiones Beta (`vX.Y.Z-beta.N`)
Cuando una versión Alpha tiene todas las funciones previstas y parecen estables, pasa a **Beta** (por ejemplo, `v1.2.0-beta.1`).
- **Contenido**: Candidatas con todas las funciones listas. No se añaden funciones nuevas en Beta—solo correcciones de errores para hacerla cada vez más estable.
- **Duración en Beta**: No hay un plazo fijo; la promoción a Oficial depende del tiempo en Beta y de cuánto la pruebe e informe la comunidad.

### 🟢 Versiones Oficiales / Producción (`vX.Y.Z` y parches `vX.Y.Z+1`)
Cuando una Beta lleva tiempo publicada sin que se informen problemas, se promueve a **Oficial** (Producción), por ejemplo `v1.1.0`.
- **Contenido**: Versiones estables recomendadas para clubes, carreras oficiales y uso diario.
- **Parches (`v1.1.0` → `v1.1.1` → `v1.1.2`)**: Solo reciben correcciones de errores seguras y de bajo riesgo.
- **Correcciones complejas**: Si una corrección es arriesgada y ya existe una Beta abierta, se incorpora en la **Beta** (o en **Alpha**) para no desestabilizar la versión Oficial.

---

## Números de Versión y Cómo Comprobar la Tuya {: #version-numbers }

| Formato | Significado | Ejemplo |
| :--- | :--- | :--- |
| **`vX.Y.Z`** | Versión Oficial de Producción (`MAYOR.MENOR.PARCHE`) | `v1.1.0`, `v1.1.1` |
| **`vX.Y.Z-beta.N`** | Versión preliminar Beta para `vX.Y.Z` | `v1.2.0-beta.1` |
| **`vX.Y.Z-alpha.YYYYMMDD`** | Compilación Alpha diaria automática | `v1.2.0-alpha.20261228` |
| **`vX.Y.Z-alpha.<hash>`** | Compilación Alpha manual de un commit | `v1.2.0-alpha.a1b2c3d` |

### Cómo ver tu versión actual
- **Ayuda → Acerca de**: Muestra tanto la **Versión del Cliente** como la **Versión del Servidor**.
- **Pantalla de inicio / conexión**: Muestra ambas versiones al conectar.

> [!IMPORTANT]
> Indica siempre tu versión exacta de RC2 (por ejemplo, `v1.1.0` o `v1.2.0-beta.1`) al hacer preguntas o usar **Ayuda → Informar de un error**.

---

## Canales de Actualización y Actualizaciones Automáticas {: #release-channels }

En **Configuración de Carrera**, abre **Ajustes → Actualizaciones automáticas** (requiere acceso de Administrador) para elegir canal o pulsa **Buscar actualizaciones**:

- **Versiones de producción**: Solo busca versiones **Oficiales** (`vX.Y.Z`).
- **Versiones Beta**: Busca versiones **Beta** y **Oficiales**.
- **Compilaciones Alpha diarias**: Busca compilaciones **Alpha** diarias y manuales.
- **Desactivado**: Desactiva la comprobación automática (la búsqueda manual sigue comprobando **Versiones de producción**).

---

## Actualizar (Upgrade) y Volver Atrás (Downgrade) {: #upgrading-and-downgrading }

### Actualizar a una versión más nueva
Actualizar hacia adelante (por ejemplo, `v1.1.0` → `v1.2.0`) es compatible y conserva tu base de datos SQLite (`racecoordinator.db`), pistas, pilotos, carreras, temporadas, diseños, recursos e historial.

### Degradar a una versión anterior (Downgrade)
A diferencia de Race Coordinator 1 (RC1), **RC2 permite volver a una versión anterior** (por ejemplo, bajar de `v1.2.0` Alpha/Beta a `v1.1.0` Oficial). Sin embargo, las configuraciones creadas en una versión más nueva pueden usar opciones inexistentes en la anterior:

1. **Confirmación de degradación**: El actualizador advierte antes de instalar que algunas funciones pueden quedar inaccesibles.
2. **Solo lectura (Versión degradada) (insignia `lock`)**: Si una carrera usa funciones esenciales de una versión más reciente, RC2 la bloquea en modo **Solo lectura** y desactiva la edición, **Iniciar carrera** y **Carrera demo** para proteger tus ajustes.
   - Para usarla en la versión anterior, pulsa **Duplicar para ejecutar** (`content_copy`) en **Configuración de Carrera** (o duplícala en el **Editor de Carreras**) para crear una copia editable con valores alternativos compatibles, manteniendo intacta la original para cuando vuelvas a actualizar.
3. **Ajustes ignorados (`warning_amber`)**: Si solo tiene opciones secundarias nuevas, la carrera puede ejecutarse y RC2 conserva los campos desconocidos al guardar otros cambios.

> [!WARNING]
> No se recomienda cambiar con frecuencia entre versiones mayores o menores. Exporta siempre una copia de seguridad de la base de datos (**Ajustes → Bases de datos → Exportar base de datos**, `.zip`) antes de actualizar o degradar.

---

## Recomendaciones y Pruebas Comunitarias {: #recommendations }

- **Nunca actualices justo antes de una carrera sin tiempo para probar**: Actualiza solo cuando tengas margen para verificar hardware, sensores y formatos, o cuando necesites una corrección/función concreta. Haz una prueba rápida con **Carrera demo** o vueltas de prueba.
- **Importancia de probar Beta y Alpha**: RC2 necesita usuarios que acompañen las versiones de **Alpha** → **Beta** → **Oficial**. Si todos esperan a la Oficial, solo el paso del tiempo fuerza los lanzamientos y los errores aparecen tarde.
- **Informa los errores con tu versión**: Usa **Ayuda → Informar de un error** (con registros de diagnóstico anonimizados) o [GitHub Issues](https://github.com/daufderheide/racecoordinator2/issues). En general, las correcciones de errores tienen prioridad sobre nuevas funciones en cualquier canal.
