# Operación en el Día de Carrera

## Inicio y Pausa de Carreras

Durante el día de carrera, las operaciones en pista transitan por estados automatizados gestionados por el director de carrera mediante teclas de acceso rápido, la barra de herramientas o pulsadores de pista:

### Inicio de Mangas
- **Parrilla y Cuenta Regresiva**: Al iniciar una manga, Race Coordinator 2 activa una cuenta atrás automatizada (configurada en las opciones de Auto Inicio o Retardo de Inicio del editor). Tonos acústicos y semáforos visuales preparan a los pilotos.
- **Bandera Verde**: Al llegar a cero, se enciende la corriente en la pista y la carrera entra en estado `Racing`.
- **Tiempo de Reacción**: Si "Iniciar detrás del sensor" está activado, el primer paso por el sensor registra el tiempo de reacción en la salida en vez de una vuelta completa.

### Pausas y Banderas Amarillas
- **Activación de Pausa**: Pulsando la barra espaciadora, haciendo clic en el icono de **Pausa** o accionando un pulsador externo de parada, se declara inmediatamente bandera amarilla (`Paused`).
- **Corte Inmediato de Energía**: Los relés de corriente abren al instante para detener los coches.
- **Captura de Tiempos Parciales**: En ese mismo milisegundo, la interfaz de hardware captura el tiempo parcial transcurrido de cada coche y lo guarda en su tiempo pendiente. En carreras configuradas con **Segmentos automáticos**, el sistema calcula y muestra segmentos de pausa temporales para que la clasificación en vivo refleje con exactitud la posición en pista durante la bandera amarilla.
- **Coches que Cruzan la Meta por Inercia (Vueltas de Deriva)**: Si un coche se aproximaba a la meta al cortarse la corriente, su impulso puede llevarlo a cruzar el sensor.
    - Si el sensor se activa dentro del **Tiempo de deriva** configurado, el paso se valida como **Vuelta de Deriva** (`isDrift: true`). Aparece la insignia **`DRIFT`** en el carril, suena el aviso urgente de audio y se acredita la vuelta al piloto.
    - Si se activa tras expirar el margen, se descarta para evitar registros accidentales de los comisarios.
    - Para más detalles, consulte [Editor de Carreras: Mecánica de Deriva y Cronometraje de Drift](race-editor.es.md#drifting-and-drift-timing).

### Reanudación de la Carrera
- **Reinicio con Bandera Verde**: Al desactivar la pausa, recomienza la cuenta atrás. Con la bandera verde, la corriente vuelve, los segmentos temporales de pausa se limpian y los cronómetros de hardware inician desde cero.
- **Completar la Vuelta (Vueltas con Deriva Involucrada)**: Cuando un coche detenido en pista reanuda la marcha y cruza la meta bajo bandera verde, su tiempo de vuelta suma el parcial previo y el tiempo posterior. Es una **Vuelta con Deriva Involucrada**. Si "Excluir vueltas con derrape de los récords" está activo, la vuelta se suma a la manga pero no cuenta para récords.

## Control de tandas y mecánica de finalización {: #finishing-heats }

Cuando una tanda llega a su conclusión programada (el tiempo llega a cero o el líder completa las vueltas fijadas), la pantalla y el hardware de pista actúan según el modo de **Permitir llegada**:

- **Corte instantáneo de corriente (`None` o `NoneAutoSegments`)**: La corriente de pista cae al instante. En el modo `NoneAutoSegments`, el servidor calcula de inmediato el crédito fraccionario ($\text{tiempoParcial} / \text{vueltaMediana}$, máx. 0,99) para todos los coches rezagados y actualiza la clasificación.
- **Vueltas de llegada (`Allow` o `SingleLap`)**: La corriente sigue activa en los carriles en carrera. Los pilotos completan sus vueltas fijadas o su vuelta final en curso. Al cruzar la meta, su carril se apaga y muestra la bandera de **Piloto en meta** (Roja).
- **Vuelta de llegada con segmentos automáticos (`SingleLapAutoSegments`)**: La corriente permanece encendida mientras el servidor congela los tiempos parciales. Los pilotos completan una vuelta de enfriamiento. Al cruzar el sensor, se aplica su crédito de segmentos, se apaga su carril y el coche se detiene con seguridad. Al cruzar todos, la corriente general cae.
- **Cuenta atrás DNF de permitir terminar (`allow_finish_dnf_time`)**: Cuando se configura por encima de `0`, el cronómetro muestra la cuenta atrás DNF con **Permitir terminar** debajo durante la fase de llegada. Si el temporizador DNF expira antes de que un coche averiado finalice, la manga termina igualmente, los pilotos DNF no reciben segmentos automáticos y su tiempo total aumenta con el tiempo transcurrido desde su última vuelta.

Para fórmulas completas y detalles de configuración, consulte [Editor de carreras: Modos de permitir llegada y cálculo automático de segmentos](race-editor.es.md#allow-finish-options).

## Modificar y regenerar mangas {: #modifying-heats }

Abra **Modificar Mangas** desde el menú **Control de carrera** (o un botón de acción del diseño) en la pantalla de carrera para revisar, reordenar, añadir, eliminar o regenerar mangas y asignaciones de carril.

### Cuándo y por qué se bloquean las mangas iniciadas
Las mangas que **ya han comenzado, están en curso o ya han terminado** no pueden editarse, reordenarse ni eliminarse, y muestran un icono de candado (`lock`):

- **Cuándo se bloquea una manga**: Una manga queda bloqueada en cuanto comienza su cuenta atrás de salida (`Starting`), mientras está en carrera (`Racing`), en pausa (`Paused`), en fase de llegada (`Heat Over`) o una vez completada o superada. Al finalizar la carrera (`Race Over`), todas las mangas quedan bloqueadas. Además, ningún piloto o equipo que ya haya corrido en una manga iniciada puede eliminarse de la carrera.
- **Qué mangas siguen siendo editables**: Solo las mangas futuras **aún no iniciadas** —junto con la manga actual mientras siga sin iniciarse (o tras usar **Reiniciar Manga** para borrar sus datos y devolverla al estado **No iniciada**)— permiten intercambiar pilotos, arrastrarlos entre carriles o mangas, añadir, reordenar o eliminar mangas.
- **Por qué se impide su modificación**: Bloquear las mangas iniciadas y en curso protege la **integridad de la carrera, las vueltas y segmentos registrados, el consumo de combustible, las penalizaciones por accidentes y la clasificación general**. Alterar los carriles o quitar mangas o pilotos después de registrar datos invalidaría los resultados de la manga y corrompería las clasificaciones y estadísticas.

### Cómo funciona Regenerar Mangas con mangas iniciadas
En **Modificar Mangas** (`Cuadrícula completa`), hacer clic en **Regenerar mangas** (`sync`) recalcula la rotación de mangas a partir de la lista actual de participantes:

- **Conservación de mangas iniciadas y activas**: Regenerar mangas mantiene intactas todas las mangas hasta la **última manga iniciada** y solo recalcula las mangas aún no iniciadas posteriores.
- **Cuándo tiene éxito**: La regeneración tiene éxito siempre que el nuevo programa asigne **exactamente a los mismos pilotos en los mismos carriles** en cada manga ya iniciada y no elimine ninguna manga iniciada del programa (por ejemplo, al añadir un piloto tardío o quitar a alguien que solo aparecía en mangas futuras aún no iniciadas).
- **Cuándo se bloquea**: Si recalcular la rotación cambiara algún piloto o carril en una manga ya iniciada —o eliminara una manga iniciada del programa—, el servidor rechaza la operación (`Fallo al regenerar mangas`) para proteger esas mangas. El cuadro de diálogo enumera cada manga iniciada afectada (indicando cuántos carriles cambian o si sería eliminada) y ofrece el botón **Más información** para comparar carril por carril la alineación bloqueada actual frente a la propuesta generada.
- **Ajustar mangas futuras tras un conflicto**: Si la rotación automática no puede conservar las mangas anteriores, ajuste manualmente las mangas **no iniciadas** restantes en la **Cuadrícula completa** (intercambiando pilotos, arrastrando pilotos entre mangas futuras o añadiendo/eliminando mangas sin iniciar) o reinicie la carrera para generar un programa nuevo desde la Manga 1.

## Ajustes de Vueltas y Tiempo

Los directores de carrera pueden ajustar manualmente el recuento de vueltas y los tiempos de manga de los pilotos directamente desde la pantalla de carrera para resolver incidentes en pista, fallos de detección de sensores o penalizaciones:

### Cómo abrir el diálogo de ajuste
- **Clic en celda**: Haga clic izquierdo en cualquier celda o tarjeta de **Vueltas** (`lapCount`, `physicalLapCount`) o **Tiempo Total** (`totalTime`, `overallTotalTime`) para ese carril.
- **Menú Control de carrera**: Abra el menú **Control de carrera** y seleccione **Ajustar secciones de vuelta/tiempo** para modificar cualquier piloto en cualquier manga actual, previa o no iniciada en lote.
- **Pantallas de Resultados**: También accesible desde las pantallas de **Resultados de Manga** y **Resultados de Carrera** para editar mangas ya disputadas.

### Atajos rápidos (Vueltas)
Al hacer clic sobre una celda interactiva de vueltas:
- **`Shift + Clic Izquierdo`**: Añade +0.25 vueltas (+1/4 de vuelta) inmediatamente sin abrir el diálogo.
- **`Alt + Clic Izquierdo`**: Quita -0.25 vueltas (-1/4 de vuelta) inmediatamente sin abrir el diálogo.

### Controles del Diálogo
1. **Secciones de Vuelta**: Ingrese secciones de pista (por ejemplo, sobre 100 secciones por vuelta) para ajustar el número de vueltas. Una vista previa en vivo indica la fracción equivalente (ej. 25 secciones = 0.25 vueltas).
2. **Ajuste de Tiempo**: Ingrese segundos positivos (penalización, ej. `+5.000`) o negativos (compensación de tiempo, ej. `-2.500`) con precisión de milisegundos (`0.001s`).
3. **Vista previa de Tiempo Total**: El diálogo calcula y muestra el tiempo total ajustado del piloto en tiempo real antes de aplicar los cambios.

### Efecto en Clasificaciones y Métricas
- **Vueltas Ajustadas**: Modifica directamente la posición en clasificaciones por **Mayor Número de Vueltas** y actualiza las diferencias de vuelta (`gapLeader`, `gapPosition`). No modifica las vueltas físicas reales, la mejor vuelta, la vuelta mediana ni el ritmo promedio de vueltas físicas.
- **Tiempo Total Ajustado**: Modifica la posición en clasificaciones por **Tiempo Total Más Rápido**, actúa como desempate principal entre pilotos con las mismas vueltas, y actualiza el **Tiempo Promedio de Vuelta** ($\text{Tiempo Total Ajustado} / \text{Vueltas Físicas}$) y los márgenes de tiempo.
- **Métricas Protegidas**: La **Mejor Vuelta** y la **Vuelta Mediana** se preservan estrictamente en función de las vueltas físicas reales y nunca son modificadas por ajustes de tiempo.

---

## Operaciones de Crash and Learn {: #crash-and-learn-operations }

Cuando una carrera se disputa con **Crash and Learn (CNL)** habilitado, Race Coordinator 2 rastrea las salidas de pista (accidentes), aplica límites de accidentes, asigna penalizaciones automáticas y gestiona descalificaciones en tiempo real.

### Detección de Accidentes y Botones de Pausa
- **Detección Automática de Accidentes**: Si está configurado y el tiempo de vuelta supera el umbral de **Tiempo de Accidente Automático**, el sistema detecta una salida de pista y anota un accidente al piloto.
- **Banderas Amarillas Automáticas**: Si **Pausar manga tras accidente** está activado, un accidente automático provoca una bandera amarilla inmediata y corta la corriente de la pista.
- **Múltiples Accidentes por Vuelta**: Si **Permitir múltiples accidentes por vuelta** está habilitado, un coche fuera de pista sumará un accidente adicional cada vez que transcurra el tiempo configurado sin cruzar la meta.
- **Botones de Pausa por Carril**: En pistas con botones de llamada por carril, pulsarlo pausa la manga y asigna un accidente al carril correspondiente. Pulsar otros botones durante la pausa no suma accidentes adicionales.

### Mecánica de Descalificación (DQ)
Cuando un piloto supera el **Límite Máximo de Accidentes** (por ejemplo, 4 accidentes cuando el límite es 3):
- **Bandera Negra**: El estado del carril cambia inmediatamente a bandera negra (`flag.disqualified`).
- **Corte de Corriente del Carril**: Si la pista dispone de relés por carril, la corriente de ese carril se desconecta al instante.
- **Detención de Vueltas**: Las lecturas del sensor y las vueltas se ignoran para los pilotos descalificados durante el resto de la manga.
- **Cero segmentos automáticos**: En carreras con segmentos automáticos (`NoneAutoSegments` o `SingleLapAutoSegments`), un piloto descalificado recibe $0$ segmentos automáticos. Debido a que una colisión o detección automática de salida detiene al piloto en la pista, asignar segmentos automáticos recompensaría artificialmente a un piloto descalificado con hasta $0.99$ vueltas.
- **Posición en la Clasificación**: Un piloto descalificado nunca puede quedar por delante de un piloto no descalificado en la manga. Si varios pilotos son descalificados, se ordenan según su puntuación ajustada por el **Porcentaje de Puntuación tras Descalificación**.

### Revisión y Ajuste de Accidentes y Penalizaciones
Los directores de carrera tienen control manual total:
- **Widgets de Contador de Accidentes**: Las columnas de carril muestran el número de accidentes de la manga actual.
- **Ajustes Manuales**: Mediante los controles o el diálogo **Ajustar Secciones de Vuelta / Tiempo**, es posible añadir o restar accidentes.
- **Reversión de Descalificación**: Si se reducen los accidentes al límite o por debajo, la descalificación se revierte de inmediato: la bandera vuelve a verde, se restaura la corriente y se recalculan las penalizaciones.
- **Visibilidad de Penalizaciones**: Las vueltas y tiempo de penalización se muestran en el diálogo junto a los campos de ajuste.
