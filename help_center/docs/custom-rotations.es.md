# Conjuntos de Rotaciones Personalizadas

## Descripción General {: #overview }

El **Editor de Conjuntos de Rotaciones Personalizadas** le permite diseñar, editar y organizar esquemas de rotación de heats a medida para su pista. Mientras que Race Coordinator 2 proporciona rotaciones algorítmicas estándar como **Round Robin**, **Round Robin Europeo**, **Heat Individual** y **Carreras Step Up**, los conjuntos de rotaciones personalizadas ofrecen a los directores de carrera un control manual total, carril por carril, sobre la programación de pilotos, el orden de los heats y las asignaciones de carriles.

Un **Activo de Conjunto de Rotaciones Personalizadas** representa una colección (o conjunto) de configuraciones de rotación individuales adaptadas específicamente al número de carriles físicos de una pista (como 2, 4, 6 u 8 carriles). Dentro de un único activo de conjunto de rotaciones personalizadas, puede definir múltiples patrones de rotación optimizados para diferentes cantidades de participantes.

Los conjuntos de rotaciones personalizadas son ideales para:

- **Configuraciones de Pistas Irregulares:** Pistas con características de carril específicas, configuraciones con hándicap o requisitos de calle de boxes.
- **Formatos de Club y Reglas Internas:** Cronogramas de rotación tradicionales de clubes donde deben mantenerse estrictamente emparejamientos de pilotos o secuencias de carriles específicas.
- **Secuencias de Etapas y Turnos Fijos:** Carreras de exhibición especiales, derbis o formatos por equipos donde las secuencias algorítmicas de Round Robin no se ajustan a las reglas del evento.

---

## Cómo Funcionan los Conjuntos de Rotaciones Personalizadas {: #how-custom-rotations-work }

### Capacidad Máxima de Pilotos por Rotación {: #maximum-driver-capacity }

Un activo de conjunto de rotaciones personalizadas no define solo un cronograma estático individual; contiene un **conjunto de rotaciones**, donde **cada rotación especifica una rotación para un número máximo de pilotos** (`numDrivers`).

Dentro de cada rotación:

- **Cabezas de Serie de Pilotos Virtuales:** Los pilotos se identifican mediante números de cabeza de serie: `Piloto 1`, `Piloto 2`, ... hasta `Piloto N` (donde `N` es la capacidad máxima de pilotos de la rotación).
- **Asignaciones de Carril:** Para cada heat, a cada carril físico se le asigna un piloto virtual específico (p. ej. Carril 1: Piloto 1, Carril 2: Piloto 2), o se deja vacío/sin asignar.
- **Siembra de Participantes:** Cuando comienza una carrera, los pilotos registrados se asignan a las cabezas de serie 1 a $M$ según su orden de siembra en la carrera (o un orden de clasificación aleatorio).

Por ejemplo, un activo "Sprint de Club de 4 Carriles" puede contener:

- Una **Rotación de 4 Pilotos:** Un cronograma de 4 heats donde 4 pilotos corren una vez en cada uno de los 4 carriles.
- Una **Rotación de 5 Pilotos:** Un cronograma de 5 heats donde 5 pilotos rotan a través de los 4 carriles, descansando un piloto en cada heat.
- Una **Rotación de 6 Pilotos:** Un cronograma de 6 heats que garantiza un tiempo de pista equilibrado.
- Una **Rotación de 8 Pilotos:** Un cronograma de 8 heats para una mayor concurrencia.

---

### Algoritmo de Selección de Rotación {: #rotation-selection-algorithm }

Cuando comienza una carrera configurada con un formato de rotación personalizada (o cuando el editor de carreras genera la vista previa en vivo de los heats), Race Coordinator 2 determina automáticamente qué rotación del conjunto del activo debe utilizarse.

El sistema cuenta el número de pilotos activos participantes (`driverCount`) y selecciona la rotación óptima mediante una estricta **estrategia de priorización de tres niveles**:

#### 1. Nivel 1: Coincidencia Exacta {: #selection-tier-1 }
El sistema busca primero una rotación cuyo número máximo de pilotos configurado (`numDrivers`) **coincida exactamente** con el número de pilotos activos (`numDrivers == driverCount`).

- **Resultado:** Se selecciona la rotación con coincidencia exacta.
- **Mapeo de Carriles:** Cada piloto participante se asigna 1:1 a su cabeza de serie virtual correspondiente (el Piloto 1 corre como Cabeza de serie 1, el Piloto 2 como Cabeza de serie 2, etc.). No hay carriles vacíos a menos que la rotación se haya diseñado explícitamente con carriles desocupados.

#### 2. Nivel 2: Más Cercana por Encima (Rotación Menor Mayor que el Número de Pilotos) {: #selection-tier-2 }
Si ninguna rotación coincide con el recuento exacto, el sistema busca todas las rotaciones del conjunto cuya capacidad máxima de pilotos sea **mayor que** el recuento de pilotos activos (`numDrivers > driverCount`). Entre estas, selecciona la rotación con la **menor diferencia**:

$$\min(\text{numDrivers} - \text{driverCount})$$

- **Resultado:** Se selecciona la rotación más cercana por encima para garantizar que todos los pilotos participantes puedan competir.
- **Gestión de Carriles Vacíos:** Como hay menos pilotos presentes que para los que se diseñó la rotación, cualquier espacio de carril asignado a una cabeza de serie virtual que supere el número de pilotos activos (`Cabeza de serie > driverCount`) se llena automáticamente con un **espacio de piloto vacío** (`Driver.EMPTY_DRIVER`). Ese carril correrá desocupado en ese heat, mientras que todos los pilotos participantes competirán en sus posiciones programadas.

#### 3. Nivel 3: Más Cercana por Debajo (Rotación Mayor Menor que el Número de Pilotos) {: #selection-tier-3 }
Si el número de pilotos activos supera la capacidad máxima de **todas** las rotaciones definidas en el conjunto (por ejemplo, si participan 9 pilotos, pero la rotación más grande del conjunto solo admite 8 pilotos), el sistema recurre a la rotación con la **mayor capacidad inferior al número de pilotos activos**:

$$\min(\text{driverCount} - \text{numDrivers})$$

- **Resultado:** Se selecciona la rotación más cercana por debajo.
- **Limitación de Capacidad:** Solo los pilotos cuya cabeza de serie esté dentro de la capacidad de la rotación seleccionada (Pilotos 1 a `numDrivers`) serán programados para competir en esos heats. Los pilotos con índices de cabeza de serie superiores a `numDrivers` no recibirán asignaciones de heat.

!!! tip "Consejo de Diseño: Cubra Todos los Tamaños de Parrilla"
    Para garantizar que todos los pilotos compitan sin participantes no programados ni carriles vacíos imprevistos, cree una rotación para cada tamaño de parrilla esperado (p. ej., 4, 5, 6, 7 y 8 pilotos) dentro del mismo activo de conjunto de rotaciones personalizadas.

---

### Ejemplos Prácticos de Selección {: #selection-examples }

Suponga que tiene un activo de conjunto de rotaciones personalizadas con tres rotaciones definidas: **4 Pilotos**, **6 Pilotos** y **8 Pilotos**. La tabla siguiente muestra qué rotación selecciona Race Coordinator 2 según la cantidad de participantes:

| Pilotos Registrados | Disponibles en Conjunto | Rotación Seleccionada | Regla de Selección | Comportamiento en Pista y Carriles Vacíos |
| :---: | :---: | :---: | :---: | :--- |
| **4 Pilotos** | 4, 6, 8 | **Rotación de 4 Pilotos** | **Nivel 1 (Coincidencia Exacta)** | Ajuste perfecto. Todos los carriles llenos; compiten los 4 pilotos. |
| **5 Pilotos** | 4, 6, 8 | **Rotación de 6 Pilotos** | **Nivel 2 (Más Cercana por Encima)** | Los puestos de cabeza de serie 6 corren vacíos. Compiten los pilotos 1–5. |
| **6 Pilotos** | 4, 6, 8 | **Rotación de 6 Pilotos** | **Nivel 1 (Coincidencia Exacta)** | Ajuste perfecto. Todos los carriles llenos; compiten los 6 pilotos. |
| **7 Pilotos** | 4, 6, 8 | **Rotación de 8 Pilotos** | **Nivel 2 (Más Cercana por Encima)** | Los puestos de cabeza de serie 8 corren vacíos. Compiten los pilotos 1–7. |
| **8 Pilotos** | 4, 6, 8 | **Rotación de 8 Pilotos** | **Nivel 1 (Coincidencia Exacta)** | Ajuste perfecto. Todos los carriles llenos; compiten los 8 pilotos. |
| **9 Pilotos** | 4, 6, 8 | **Rotación de 8 Pilotos** | **Nivel 3 (Más Cercana por Debajo)** | Compiten los pilotos 1–8. El piloto 9 queda sin programar. |

---

## Creación de un Conjunto de Rotaciones Personalizadas {: #creating-custom-rotations }

Para abrir el Editor de rotaciones personalizadas y crear un conjunto de rotaciones:

1. Abra **Configuración de carrera → Rotaciones personalizadas** desde el menú principal (o en el [Editor de Carreras](race-editor.md), seleccione **Conjunto de rotaciones personalizadas** y haga clic en el **lápiz** para editar uno compatible o en **`+`** para crear uno preseleccionado para esa pista).
2. Haga clic en **`+`** en la barra de herramientas superior para crear un nuevo conjunto (o en **Nuevo conjunto de rotaciones** cuando aún no haya ninguno). Los conjuntos nuevos se abren en modo **Edición**; los guardados se abren en modo **Vista** hasta pulsar el **lápiz de edición** (`edit`) o `Ctrl+E`.
3. Introduzca un **Nombre del conjunto** único en la parte superior del panel izquierdo.
4. En **Configuración → Pista y grupos**, seleccione la **Pista** cuyo número de carriles se aplica a todas las rotaciones del conjunto.
5. En **Rotaciones**, haga clic en **+ Rotación** al final de la lista (o en la tarjeta de estado vacío) para añadir su primera rotación (consulte [Adición de Rotaciones al Conjunto](#adding-rotations)). Los cambios se guardan automáticamente con Deshacer/Rehacer (`Ctrl+Z` / `Ctrl+Y`).

### Cómo orientarse {: #section-menu }

El Editor de rotaciones personalizadas utiliza el diseño estándar de dos columnas:

- **Panel izquierdo:** El campo **Nombre del conjunto** y el esquema plegable **Secciones** (**Pista y grupos**, además de **General**, **Lista de mangas** y **Resumen** para cada rotación). Al desplazarse a la derecha, el esquema resalta la sección activa. Incluye buscador y `«` / `»` para plegar el panel lateral.
- **Panel derecho:** Tarjetas desplazables organizadas en **Configuración** (**Pista y grupos** con el selector de **Pista** y la tabla **Tamaños de parrilla**) y **Rotaciones** (una tarjeta desplegable por número de pilotos, dividida en **General**, **Lista de mangas** y **Resumen**). La barra superior incluye **Zoom** (`50%`–`150%`), **Expandir/Contraer todo** y **Ordenar rotaciones** (`swap_vert`). Incluso en modo **Vista**, puede desplegar tarjetas, filtrar grupos o escalones, contraer filas de descanso, resaltar pilotos y usar **Exportar rotación** o **Exportar** en la barra superior.

---

## Diseño de Heats y Carriles {: #designing-heats }

### Adición de Rotaciones al Conjunto {: #adding-rotations }

Cada rotación tiene su propia tarjeta desplegable (con el nombre de su número de pilotos, por ejemplo **4 pilotos** o **6 pilotos**) dividida en tres subtarjetas: **General**, **Lista de mangas** y **Resumen**.

1. Haga clic en **+ Rotación** al final de la sección **Rotaciones** (debajo de la última tarjeta). Las rotaciones nuevas se añaden al final con una manga vacía y toman por defecto el siguiente número de pilotos disponible por encima de la anterior (`numDrivers + 1`).
2. En **General**, ajuste **Pilotos**, añada una **Descripción** opcional (p. ej., `EURO D18 G3-666 X>1`, `Formato Sprint` o `Exhibición`) y configure las posiciones de ascenso **Step-Up**. Si dos rotaciones tienen la misma cantidad de pilotos, ambas muestran una insignia y alerta de error.
3. Elija una rotación predeterminada (**Round Robin**, **Friendly Round Robin**, **Round Robin Europeo**, **Manga Única**, **Manga Única (Solo)** o **Manga Única (Solo Todos los Carriles)**) en **General** y haga clic en **Rellenar** para generar las mangas automáticamente según la cantidad de pilotos y carriles.
4. **General** también ofrece el botón **Exportar rotación** para exportar únicamente esa rotación.

### Adición y Reordenación de Heats {: #adding-heats }

Dentro de **Lista de mangas**, hay una fila por manga y una columna por carril físico con su color. Los pilotos que no corren una manga aparecen en la fila **Descansa** justo debajo de los carriles.

- **Añadir manga:** haga clic en **+ Manga** al final de **Lista de mangas**.
- **Etiqueta de la manga:** cada fila muestra **Manga k**, su grupo y escalón (si hay límites de ascenso).
- **Reordenar mangas:** arrastre una fila por su asa (`drag_indicator`) a la derecha.
- **Eliminar manga:** haga clic en la papelera (`delete`) al final de la fila.

### Asignación de Pilotos a Carriles {: #assigning-drivers }

En modo **Edición**, cada carril es interactivo directamente en su lugar:

- **Asignar o vaciar un carril (Selector de carril):** haga clic en un carril vacío o en la flecha (`▾`) de un carril ocupado para abrir el selector anclado. Elija un piloto en **Disponibles** (ordenados por menor número de mangas), pulse **Carril vacío** para liberarlo o seleccione una posición **Step-Up** (`Ascenso 1`, `Ascenso 2`, etc.).
- **Intercambiar pilotos entre carriles:** arrastre un carril ocupado hasta otro carril de la misma manga —o de otra manga— para intercambiarlos.
- **Resaltar un piloto:** haga clic en la etiqueta de cualquier piloto en un carril (o en **Descansa** o en **Resumen**) para resaltarlo en todas las mangas tanto en modo Vista como en Edición. Puede resaltar varios pilotos a la vez en distintos colores.

### Asignaciones de Grupo {: #group-assignments }

En modo Edición, cada fila de manga incluye un campo numérico **Grupo** debajo del título de la manga, a la izquierda:

- Asigne mangas a diferentes números de grupo (p. ej., `1`, `2`) al organizar carreras por grupos.
- Los pilotos de diferentes grupos compiten de forma independiente, y las clasificaciones pueden separarse por grupo en la configuración de la carrera.
- Si la rotación usa varios grupos o escalones, los filtros de **Lista de mangas** permiten ver un grupo o escalón cada vez y alternar separadores de grupo.
- Si asigna el mismo piloto a mangas de más de un grupo, esas mangas muestran un icono de advertencia y la tarjeta de rotación marca un error.

### Resumen: Equilibrio de carriles y descanso entre mangas {: #lane-equality-validation }

La subtarjeta **Resumen** supervisa la equidad de cada rotación en tiempo real:

- **Insignia de cabecera:** la cabecera muestra una marca verde cuando el reparto de carriles es exacto, una advertencia naranja si es desigual o un icono rojo en errores de validación (como recuentos duplicados o pilotos de ascenso en el Escalón 1).
- **Equilibrio de carriles:** muestra cuántas veces corre cada piloto cada carril (verde = equilibrado, naranja = menos, rojo = más).
- **Descanso entre mangas:** muestra una franja por piloto a lo largo de todas las mangas para detectar esperas largas o mangas consecutivas.

### Tamaños de parrilla {: #field-sizes }

La tabla **Tamaños de parrilla** en **Configuración → Pista y grupos** indica qué rotación del conjunto usará una carrera según el número de inscritos:

- **exacta:** hay una rotación para ese número exacto de pilotos.
- **k vacío(s):** se usa la rotación mayor más cercana y las `k` plazas sobrantes corren vacías.
- **k no corren:** solo hay rotaciones menores; se usa la mayor más cercana y `k` pilotos no corren.

### Ordenación y Organización de Rotaciones {: #sorting-rotations }

- **Ordenar rotaciones:** haga clic en **Ordenar rotaciones por cantidad de pilotos** (`swap_vert`) en la barra de título superior para ordenar las tarjetas de menor a mayor número de pilotos.

---

## Carreras Step Up y Escalones de Progresión {: #step-up-races }

Race Coordinator 2 es totalmente compatible con **carreras Step Up** (también conocidas como carreras de escalera, progresión por mangas principales o bump-up) dentro de conjuntos de rotaciones personalizadas. En un formato step up, la competición se organiza en niveles o rondas ascendentes—como **Final D $\rightarrow$ Final C $\rightarrow$ Final B $\rightarrow$ Final A**. Los participantes con posiciones más bajas compiten en las fases iniciales, y los mejores clasificados ascienden ("step up") a las rondas siguientes para medirse con los pilotos cabezas de serie situados en niveles superiores.

### Posiciones de ascenso (Step-Up) {: #step-up-driver-pool }

Dentro de **General** de cada rotación, el ajuste **Step-Up** define cuántas posiciones clasificatorias (`Ascenso 1`, `Ascenso 2`, etc.) aparecen en la sección **Step-Up** del selector de carril:

- **Configurar cantidad:** ajuste **Step-Up** entre `1` y `99` (por defecto toma el índice más alto usado en el conjunto o `2`).
- **Asignación a carriles:** en mangas del Escalón 2 o superior, haga clic en un carril vacío o en su flecha (`▾`) y elija una plaza **Step-Up** (`↑ Step-Up 1`, `↑ Step-Up 2`, etc.). Durante la carrera se completan automáticamente con quienes avanzan del escalón anterior.

### Límites de Ascenso y Escalones {: #step-up-boundaries }

La transición entre fases se gestiona mediante **Límites de Ascenso**:

- **Terminar un escalón:** pase el ratón entre dos mangas y haga clic en **+ terminar el escalón aquí**. Aparece una fila morada, por ejemplo *«El escalón 1 termina aquí · los mejores suben al escalón 2»*. La manga de encima es la última de ese escalón.
- **Quitar un límite:** haga clic en **Quitar** en la fila morada.
- **Cálculo automático de escalones:** cada manga tras un límite en ese grupo pasa al escalón siguiente (Escalón 1, luego **Escalón 2**, **Escalón 3**, etc.). El escalón aparece en la etiqueta de cada manga (`Escalón N`), y la barra de filtro permite mostrar un escalón cada vez.
- **Ascenso Dinámico el Día de la Carrera:** Cuando finaliza el heat límite programado durante la jornada de carreras, el motor calcula la clasificación acumulada del escalón y promueve de inmediato a los mejores clasificados a las posiciones de `Ascenso 1`, `Ascenso 2`, etc. del siguiente escalón.

### Ascensos Variables por Escalón {: #variable-step-ups }

A diferencia de las carreras step up algorítmicas estándar que imponen un número uniforme de ascensos en todas las rondas (p. ej., exactamente 2 pilotos suben en cada fase), los conjuntos de rotaciones personalizadas admiten **ascensos variables por escalón**:

- **Esquemas Personalizados de Ascenso:** Puede configurar diferentes cantidades de pilotos que suben en cada nivel. Por ejemplo:
  - **Escalón 1 (Final D):** Los 2 mejores pilotos ascienden al Escalón 2 (`Ascenso 1` y `Ascenso 2`).
  - **Escalón 2 (Final C):** Los 3 mejores pilotos ascienden al Escalón 3 (`Ascenso 1`, `Ascenso 2` y `Ascenso 3`).
  - **Escalón 3 (Final B):** Solo el 1 mejor piloto asciende a la Final A (`Ascenso 1`).
- El motor de carreras analiza las fichas de ascenso asignadas en cada escalón y promueve exactamente el número requerido de pilotos.

### Reglas y Validación de Ascensos {: #step-up-validation }

El editor aplica reglas esenciales para garantizar un desarrollo correcto:

- **Sin Pilotos de Ascenso en el Escalón 1:** El Escalón 1 es la ronda inicial donde todos los participantes deben ser pilotos registrados. Colocar un piloto de ascenso en el Escalón 1 no es válido porque no existe una ronda anterior de la cual clasificar. El editor muestra un icono de advertencia (`warning`) con el mensaje *"El escalón 1 no puede contener pilotos de ascenso."*, y el servidor denegará guardar configuraciones inválidas en el escalón 1.
- **Grupos Independientes:** Si se usan varios grupos (p. ej., Grupo 1 y Grupo 2), las escaleras de progresión y los límites de ascenso se calculan de manera independiente dentro de cada grupo.
- **Protección del Orden de Ejecución:** Las carreras step up requieren una finalización secuencial estricta para resolver los clasificados antes de iniciar el siguiente escalón. Por este motivo, opciones como **Veces a Través de Heats** ($> 1$) e **Invertir Heats** se desactivan automáticamente en carreras con ascensos para preservar la jerarquía clasificatoria.

---

## Importación y Exportación de Rotaciones {: #importing-exporting }

Puede compartir rotaciones entre equipos o archivarlas:

- **Exportar Activo Completo:** Haga clic en el botón **Exportar** de la barra de herramientas superior para descargar todo el activo de conjunto de rotaciones personalizadas como archivo `.json`.
- **Exportar Rotación Individual:** haga clic en **Exportar rotación** en la tarjeta **General** de la rotación para exportar solo esa rotación.
- **Importar Rotaciones:** Haga clic en **Importar** para cargar archivos `.json` o archivos heredados de Race Coordinator (`.txt` en formato RC1) en su activo. La descripción de la rotación adoptará automáticamente por defecto el nombre del archivo importado.

---

## Uso de Conjuntos de Rotaciones Personalizadas en Carreras {: #using-in-races }

Una vez guardado su activo de conjunto de rotaciones personalizadas:

1. Abra el [Editor de Carreras](race-editor.md).
2. En **Configuración de Carrera** (o **Mangas**), establezca el **Tipo de rotación de mangas** en **Conjunto de rotaciones personalizadas**.
3. Seleccione un conjunto compatible en **Conjunto de rotaciones personalizadas** (filtrado según los carriles de la pista). Haga clic en el **lápiz (`edit`)** para abrirlo en el editor, o en **`+`** si ningún conjunto coincide todavía con el número de carriles de la pista.
4. Ajuste la configuración según lo deseado:
   - **Veces a Través de Heats:** Repite la secuencia completa de rotación personalizada $N$ veces (desactivado si hay ascensos).
   - **Invertir Heats:** Invierte el orden de los heats para correr la secuencia al revés (desactivado si hay ascensos).
   - **Grupos:** Como su conjunto de rotaciones personalizadas ya define pilotos, carriles vacíos, orden de mangas y números de grupo, **Máximo de Grupos**, **Equilibrar Semillas**, **Permitir Carriles Vacíos**, **Forzar Múltiplo del Máximo** e **Intercalar Mangas de Grupo** quedan desactivados. Puede seguir activando o desactivando **Habilitar Grupos** (si está desactivado, se ignoran los grupos de la rotación) y configurar **Mín. Avanzando** y **Nombres de grupos**.
5. **Integración con Step Up:** Si su rotación personalizada contiene límites de ascenso y pilotos de ascenso, Race Coordinator 2 gestionará la promoción de pilotos entre fases de manera totalmente automática. En la **Vista Previa de Heats en Vivo**, los escalones iniciales muestran los pilotos asignados mientras que los escalones superiores muestran insignias provisionales de ascenso que se completarán el día de la carrera.
6. Utilice el control deslizante de **Vista Previa de Pilotos** y examine la **Vista Previa de Heats en Vivo** en el panel derecho para comprobar las asignaciones antes del día de la carrera.
