# Custom Rotation Sets

## Overview {: #overview }

The **Custom Rotation Set Editor** allows you to design, edit, and organize bespoke heat rotation schemes for your track. While Race Coordinator 2 provides standard algorithmic rotations—such as **Round Robin**, **European Round Robin**, **Single Heat**, and **Step Up** races—custom rotation sets give race directors complete, lane-by-lane manual control over driver scheduling, heat order, and lane assignments.

A **Custom Rotation Set Asset** represents a collection of individual rotation configurations specifically tailored to a track's physical lane count (such as 2, 4, 6, or 8 lanes). Within a single custom rotation set asset, you can define multiple rotation patterns optimized for different numbers of participants.

Custom rotation sets are ideal for:

- **Irregular Track Configurations:** Tracks with specific lane characteristics, handicap setups, or pit lane requirements.
- **Club Formats & House Rules:** Traditional club rotation schedules where specific driver pairings or lane sequences must be strictly maintained.
- **Fixed Staging & Stint Sequences:** Special exhibition races, derbies, or team formats where algorithmic round-robin sequences do not match the event's rules.

---

## How Custom Rotation Sets Work {: #how-custom-rotations-work }

### Maximum Driver Capacity per Rotation {: #maximum-driver-capacity }

A custom rotation set asset does not just define a single static schedule; it contains a **set of rotations**, where **each rotation specifies a rotation for a maximum number of drivers** (`numDrivers`).

Within each rotation:

- **Virtual Driver Seeds:** Drivers are identified by seed numbers: `Driver 1`, `Driver 2`, ... up to `Driver N` (where `N` is the rotation's maximum driver capacity).
- **Lane Assignments:** For each heat, each physical lane is assigned a specific virtual driver seed (e.g. Lane 1: Driver 1, Lane 2: Driver 2), or left empty/unassigned.
- **Participant Seeding:** When a race begins, registered drivers are assigned to seeds 1 through $M$ according to their race seeding order (or randomized qualifying order).

For example, a single "4-Lane Club Sprint" custom rotation set asset might contain:

- A **4-Driver Rotation:** A 4-heat schedule where 4 drivers each race once on each of the 4 lanes.
- A **5-Driver Rotation:** A 5-heat schedule where 5 drivers rotate through the 4 lanes, with one driver sitting out each heat.
- A **6-Driver Rotation:** A 6-heat schedule where 6 drivers rotate, ensuring balanced track time.
- An **8-Driver Rotation:** An 8-heat schedule accommodating larger turnouts.

---

### Rotation Selection Algorithm {: #rotation-selection-algorithm }

When a race configured with a custom rotation format begins (or when the race editor generates the live heat preview), Race Coordinator 2 automatically determines which rotation from the custom rotation set to use.

The system counts the number of active, participating drivers (`driverCount`) and selects the optimal rotation using a strict **three-tier prioritization strategy**:

#### 1. Tier 1: Exact Match {: #selection-tier-1 }
The system first searches for a rotation whose configured maximum driver count (`numDrivers`) **exactly equals** the active driver count (`numDrivers == driverCount`).

- **Result:** The exact-match rotation is selected.
- **Lane Mapping:** Every participating driver maps 1:1 to their corresponding virtual seed (Driver 1 races as Seed 1, Driver 2 as Seed 2, etc.). There are no empty lanes unless the rotation itself was explicitly designed with unoccupied lanes.

#### 2. Tier 2: Closest Above (Smallest Rotation Greater Than Driver Count) {: #selection-tier-2 }
If no rotation matches the exact driver count, the system searches for all rotations in the set whose maximum driver capacity is **greater than** the active driver count (`numDrivers > driverCount`). Among these, it selects the rotation with the **smallest difference**:

$$\min(\text{numDrivers} - \text{driverCount})$$

- **Result:** The closest larger rotation is selected to ensure all participating drivers get to race.
- **Empty Lane Handling:** Because fewer drivers are present than the rotation was designed for, any lane slot assigned to a virtual driver seed that exceeds the active driver count (i.e. `Seed > driverCount`) is automatically filled with an **empty driver slot** (`Driver.EMPTY_DRIVER`). That lane will run unoccupied for that heat, while all participating drivers race in their scheduled positions.

#### 3. Tier 3: Closest Below (Largest Rotation Less Than Driver Count) {: #selection-tier-3 }
If the active driver count exceeds the maximum capacity of **every** rotation defined in the custom rotation set (for example, 9 drivers enter, but the largest rotation in the set only supports 8 drivers), the system falls back to the rotation with the **largest capacity less than the active driver count**:

$$\min(\text{driverCount} - \text{numDrivers})$$

- **Result:** The closest smaller rotation is selected.
- **Capacity Limitation:** Only drivers whose seed falls within the selected rotation's capacity (Drivers 1 through `numDrivers`) will be scheduled to race in those heats. Any drivers with seed indices beyond `numDrivers` will not receive heat assignments.

!!! tip "Design Tip: Cover Your Field Sizes"
    To guarantee that all drivers race without unscheduled participants or unexpected empty lanes, create a rotation for each expected field size (e.g. 4, 5, 6, 7, and 8 drivers) within the same custom rotation set asset.

---

### Selection Examples in Practice {: #selection-examples }

Assume you have a custom rotation set asset with three rotations defined: **4 Drivers**, **6 Drivers**, and **8 Drivers**. The table below illustrates which rotation Race Coordinator 2 selects based on participant count:

| Registered Drivers | Available in Set | Selected Rotation | Selection Rule | Empty Lane & Field Behavior |
| :---: | :---: | :---: | :---: | :--- |
| **4 Drivers** | 4, 6, 8 | **4-Driver Rotation** | **Tier 1 (Exact Match)** | Perfect fit. All lanes filled; all 4 drivers race. |
| **5 Drivers** | 4, 6, 8 | **6-Driver Rotation** | **Tier 2 (Closest Above)** | Seed 6 slots run as empty lanes. Drivers 1–5 race. |
| **6 Drivers** | 4, 6, 8 | **6-Driver Rotation** | **Tier 1 (Exact Match)** | Perfect fit. All lanes filled; all 6 drivers race. |
| **7 Drivers** | 4, 6, 8 | **8-Driver Rotation** | **Tier 2 (Closest Above)** | Seed 8 slots run as empty lanes. Drivers 1–7 race. |
| **8 Drivers** | 4, 6, 8 | **8-Driver Rotation** | **Tier 1 (Exact Match)** | Perfect fit. All lanes filled; all 8 drivers race. |
| **9 Drivers** | 4, 6, 8 | **8-Driver Rotation** | **Tier 3 (Closest Below)** | Drivers 1–8 race. Driver 9 is unscheduled. |

---

## Creating a Custom Rotation Set {: #creating-custom-rotations }

To open the Custom Rotation Editor and create a custom rotation set:

1. Open **Race Setup → Custom Rotations** from the main menu (or in the [Race Editor](race-editor.md), set **Heat Rotation Type** to **Custom Rotation Set** and click the **pencil** icon to edit a matching set or the **`+`** icon to create one pre-selected for that track).
2. Click **`+`** in the top toolbar to create a new set (or **New rotation set** when no sets exist yet). The editor opens directly in **Edit** mode; saved sets open in **View** (read-only) mode until you click the **Edit** pencil (`edit`) or press `Ctrl+E`.
3. Enter a unique **Set Name** at the top of the left panel.
4. Under **Setup → Track and Pools**, select the **Track** whose lane count applies to every rotation in the set.
5. Under **Rotations**, click **+ Rotation** at the bottom of the list (or on the empty-rotations card) to add your first rotation (see [Adding Rotations to the Set](#adding-rotations)). Changes auto-save in Edit mode with full Undo/Redo (`Ctrl+Z` / `Ctrl+Y`).

### Finding your way {: #section-menu }

The Custom Rotation Editor uses the standard two-column editor layout:

- **Left panel:** The **Set Name** field and the collapsible **Sections** outline (**Track and Pools**, plus each rotation's **General**, **Heat List**, and **Summary** cards). Click an item to jump to it or collapse sections; scrolling on the right automatically highlights the active rotation and sub-section. With a search box you can filter sections, and `«` / `»` collapses the left rail for extra room.
- **Right panel:** Scrollable cards organized into **Setup** (**Track and Pools** with the **Track** picker and **Field Sizes** fit table) and **Rotations** (one expandable rotation card per driver count, each divided into **General**, **Heat List**, and **Summary**). Use **Zoom** (`50%`–`150%`), **Expand/Collapse All**, and **Sort Rotations by Driver Count** (`swap_vert`) in the top toolbar as needed. Even in **View** mode, you can expand/collapse cards, filter groups or steps, toggle sit-out rows, click driver pills to highlight, and use **Export Rotation** or toolbar **Export**.

---

## Designing Heats & Lanes {: #designing-heats }

### Adding Rotations to the Set {: #adding-rotations }

Each rotation has its own expandable card (named after its driver count, such as **4 drivers** or **6 drivers**) with three sub-cards: **General**, **Heat List**, and **Summary**.

1. Click **+ Rotation** at the bottom of the **Rotations** section (below the last rotation card). New rotations append at the bottom and default to one more driver than the previous rotation (`numDrivers + 1`, skipping driver counts already present in the set), starting with one empty heat.
2. In the rotation's **General** card, adjust **Drivers** (maximum driver capacity for this rotation), optionally enter a **Description** (e.g. `EURO D18 G3-666 X>1`, `Sprint Format`, or `Exhibition`), and set the **Step-Up** advancing count. If two rotations share the same driver count, the editor highlights both with an error badge and validation alert.
3. Choose a built-in rotation scheme (**Round Robin**, **Friendly Round Robin**, **European Round Robin**, **Single Heat**, **Single Heat (Solo)**, or **Single Heat (Solo All Lanes)**) in **General** and click **Fill** to populate the heats automatically for that driver count and track lane count.
4. **General** also provides a quick **Export Rotation** button to export only that driver-count rotation.

### Adding and Reordering Heats {: #adding-heats }

Inside the rotation's **Heat List** card, there is one row per heat and one column per physical lane in the lane's color. When any drivers sit out a heat, they appear in a **Sits out** row directly beneath that heat's lanes.

- **Add Heat:** Click **+ Heat** at the bottom of the **Heat List** card.
- **Heat label:** Each row shows **Heat k**, its group, and its step (when step-up boundaries exist).
- **Reorder Heats:** Drag a row by its handle (`drag_indicator`) on the right.
- **Delete Heat:** Click the trashcan icon (`delete`) at the end of the row.

### Assigning Drivers to Lanes {: #assigning-drivers }

In **Edit** mode, every lane cell is interactive without leaving the current scroll position:

- **Assign or clear a lane (Lane Picker):** Click an empty lane or the dropdown arrow (`▾`) on an occupied lane to open the anchored lane picker popover for that heat and lane. Pick a driver from **Available** (listed cleanly by fewest scheduled heats), click **Empty Lane** to clear the slot, or choose a **Step-Up** placeholder (`Step-Up 1`, `Step-Up 2`, etc.).
- **Swap drivers across lanes:** Drag any occupied lane onto another lane in the same heat—or onto a lane in another heat—to swap the two drivers.
- **Highlight a driver:** Click any driver pill on a lane (or in a heat's **Sits out** row, or in **Summary**) to toggle highlighting for that driver across all heats and Summary views in both View and Edit modes. Heats without the highlighted driver are dimmed, and you can highlight multiple drivers simultaneously in distinct colors.

### Group Assignments {: #group-assignments }

In Edit mode, each heat row has a **Group** number input under the heat title on the left:

- Assign heats to different group numbers (e.g. `1`, `2`) when staging multi-group races.
- Drivers in different groups race independently, and standings can be separated by group in the race configuration.
- When the rotation uses multiple groups or steps, filter chips at the top of **Heat List** let you display one group or step at a time and toggle group divider banners.
- Assigning the same driver seed to heats in more than one group flags those heats with a warning icon and marks the rotation with an error badge.

### Summary: Lane Balance & Rest Between Heats {: #lane-equality-validation }

Fairness is vital in slot car racing. Each rotation card's **Summary** sub-card monitors distribution while you edit:

- **Header badge:** Each rotation header shows a green check when every driver runs each lane equally often, an orange warning when lanes are uneven, or a red error icon on validation errors (such as duplicate driver counts or Step-Up drivers placed in Step 1).
- **Lane Balance:** Shows how many times each driver runs each lane (green for even share, orange for too few, red for too many).
- **Rest Between Heats:** Displays a block strip per driver across all heats—filled blocks show raced heats and gaps highlight wait intervals, with longest-wait tooltips on hover.

### Field Sizes {: #field-sizes }

The **Field Sizes** table in **Setup → Track and Pools** lists, for each participant count, which rotation in the set a race will select:

- **exact:** The set includes a rotation for that exact number of drivers.
- **k empty:** The closest larger rotation is selected, and its `k` extra driver seeds run as empty lanes.
- **k sit out:** Only smaller rotations exist, so the closest smaller rotation is used and `k` drivers do not race.

Rows matching the currently active rotation are highlighted. This table mirrors the [Rotation Selection Algorithm](#rotation-selection-algorithm).

### Sorting & Organizing Rotations {: #sorting-rotations }

- **Sort Rotations:** Click **Sort Rotations by Driver Count** (`swap_vert`) in the top toolbar to order the rotation cards in ascending order of driver count (e.g. 4 drivers, then 5, then 6). When rotations are out of order, the icon highlights to remind you.

---

## Step Up Races & Progression Ladders {: #step-up-races }

Race Coordinator 2 fully supports **Step Up races** (also known as ladder, main-event progression, or bump-up races) within custom rotation sets. In a step up format, racing is organized into ascending tiers or rounds—such as **D-Main $\rightarrow$ C-Main $\rightarrow$ B-Main $\rightarrow$ A-Main**. Lower-seeded participants compete in earlier steps, and the top-finishing drivers advance ("step up") into subsequent rounds to face higher-seeded drivers waiting in higher tiers.

### Step-Up Finishing Positions {: #step-up-driver-pool }

Inside each rotation's **General** card, the **Step-Up** count sets how many advancing positions (`Step-Up 1`, `Step-Up 2`, etc.) are listed in the **Step-Up** section of the anchored lane picker:

- **Configuring Step-Up Count:** Set **Step-Up** from `1` to `99` (it defaults to the highest step-up index already in the rotation set, or `2` if none are used).
- **Assigning to Lanes:** In any heat belonging to Step 2 or higher, click an empty lane or lane picker arrow (`▾`) and choose a **Step-Up** slot (`↑ Step-Up 1`, `↑ Step-Up 2`, etc.). During the race, these placeholders are resolved automatically from drivers advancing out of the previous step.

### Step-Up Boundaries & Ladder Steps {: #step-up-boundaries }

Progression between tiers is governed by **Step-Up Boundaries**:

- **Ending a Step:** hover between two heats and click **+ end step here**. A purple row appears, such as *"Step 1 ends here · the top finishers step up into Step 2"*. The heat above it is the last heat of that step.
- **Removing a Boundary:** click **Remove** on the purple row.
- **Automatic Step Calculation:** every heat after a boundary in that group moves up to the next step (Step 1, then **Step 2**, **Step 3**, etc.). The step is shown in each heat's label (`Step N`), and the filter bar lets you show one step at a time.
- **Dynamic Advancement on Race Day:** When the designated boundary heat completes on race day, the race engine calculates cumulative standings for that step and instantly promotes the top finishers into the `Step-Up 1`, `Step-Up 2`, etc., lane assignments in the next step.

### Variable Step-Ups per Step {: #variable-step-ups }

While standard algorithmic step-up races enforce a uniform advancement count across all rounds (e.g., strictly 2 drivers advancing from every main), custom rotation sets allow **variable step-ups per step**:

- **Custom Advancement Schemes:** You can configure different numbers of advancing drivers for each tier. For example:
  - **Step 1 (D-Main):** Top 2 drivers advance to Step 2 (`Step-Up 1` and `Step-Up 2`).
  - **Step 2 (C-Main):** Top 3 drivers advance to Step 3 (`Step-Up 1`, `Step-Up 2`, and `Step-Up 3`).
  - **Step 3 (B-Main):** Only the top 1 driver advances to the A-Main final (`Step-Up 1`).
- The race engine inspects the step-up chips assigned in each step and advances the exact number of drivers required.

### Step-Up Rules & Validation {: #step-up-validation }

The Custom Rotation Editor enforces key rules to ensure valid step ladder execution:

- **No Step-Up Drivers in Step 1:** Step 1 is the opening tier where all participants must be registered drivers. Placing a step-up driver in Step 1 is invalid because there is no prior round to qualify from. The editor displays an inline warning icon (`warning`) with the message *"Step 1 cannot contain any step-up drivers"*, and the server validation will prevent saving invalid step 1 assignments.
- **Independent Groups:** When using multiple groups (e.g. Group 1 and Group 2), step progression ladders and boundary advancements are calculated independently within each group.
- **Execution Order Safeguards:** Step-up races depend on strict sequential completion of heats so advancing drivers can be resolved before the next step begins. Consequently, options such as **Heat Times Through** ($> 1$) and **Reverse Heats** are automatically disabled for step-up races to preserve ladder integrity.

---

## Importing & Exporting Rotations {: #importing-exporting }

You can share rotations between systems or archive rotation sets:

- **Export Full Asset:** Click the **Export** button in the top toolbar to download the entire custom rotation set asset (including all rotations and heats) as a `.json` file.
- **Export Single Rotation:** Click **Export Rotation** in the rotation's **General** card to export only that single rotation.
- **Import Rotations:** Click the **Import** button in the top toolbar to load `.json` rotation files or legacy Race Coordinator (`.txt` RC1 format) rotation files into your asset. The rotation's description automatically defaults to the imported file name.

---

## Using Custom Rotation Sets in Races {: #using-in-races }

Once your custom rotation set is saved:

1. Open the [Race Editor](race-editor.md).
2. Under **Race Setup** (or the **Heats** section), set **Heat Rotation Type** to **Custom Rotation Set**.
3. Select a matching set from the **Custom Rotation Set Asset** dropdown (filtered by your selected track's lane count). Click the **pencil (`edit`)** icon beside the dropdown to jump straight into the Custom Rotation Editor, or click **`+`** if no sets match your track's lane count yet.
4. Adjust race settings as desired:
   - **Heat Times Through:** Repeats the entire custom rotation sequence $N$ times (disabled when step-ups are present).
   - **Reverse Heats:** Inverts the heat order so drivers race the schedule in reverse sequence (disabled when step-ups are present).
   - **Groups:** Because your custom rotation set already assigns each heat's drivers, empty lanes, heat order, and group numbers, **Max Groups**, **Balance Seeds**, **Allow Empty Lanes**, **Force Multiple of Max**, and **Interleave Group Heats** are disabled. You can still toggle **Enable Groups** on or off (when off, group numbers in the custom rotation are ignored) and configure **Min Advancing** and **Group Names**.
5. **Step Up Integration:** If your custom rotation set contains step-up boundaries and step-up drivers, Race Coordinator 2 automatically manages driver promotion between steps throughout the race. In the **Live Heat Preview**, initial steps show assigned drivers while higher steps display placeholder step-up badges that populate dynamically during race day.
6. Use the **Driver Count Preview** slider and inspect the **Live Heat Preview** on the right panel to verify how the rotation selection algorithm schedules heats for varying field sizes before race day.
