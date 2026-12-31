# Changelog

What changed in each version of PLOP, in plain words. Newest first.

## Unreleased

### 0.45.0 (A deck of how the room came together)
Built from the mockup you OK'd on 31 December.
- **New: make a deck**, in the side panel of a room when nothing is picked. It makes a PowerPoint file with a slide for each step: the empty room, the paint, each product going in, products moving, and before and after side by side at the end. It is saved in the project's "deliverables" folder, next to the cost sheet. A new deck never replaces an old one.
- **plop. notes the steps from now on**, while you design. What you undo isn't a step, and small nudges count as one.
- **Rooms you made before this** have no notes. plop. says so and gives you a starting order. Put it right with the arrows, and use **add an earlier spot** to show where something stood before.
- **Leave out or reword** any slide. You can change the words in PowerPoint too.
- **Every picture is from the same spot.** When something moves, the slide also shows where it was, and the little plan has an arrow.
- **Three kinds of picture:** in your **real photo** (once you've marked its corners under photos, before and after), **realistic** from the 3D view, or **cartoon**. Real ones take a few minutes each. You can carry on designing in that room, or cancel.

Small things added to the mockup:
- **turn it**, when you add an earlier spot, and **take this spot away** if you change your mind.
- Without a marked photo the choice says **realistic** instead of real photo.
- If a room has more than one marked photo, you pick which one to use.
- Little things that go in one after the other share a slide, up to four.

- Spec 1.80. Room files stay at version 15. The steps are in a new small text file beside each room.

### 0.44.0 (Clear the things out of a room photo)
Built from the mockup you OK'd on 30 December.
- **New step: "anything in the way?"** After you mark a photo's corners, plop. asks if there are things to clear before your design goes in. Your own photo always stays as the "before".
- **clear it here:** paint over a lamp, a picture or something small and press **clear it**. plop. fills in the wall, floor, ceiling or door behind it. No AI, and nothing leaves your computer. Behind big furniture it can come out smudgy, and plop. says so.
- **use an emptied copy:** for big furniture. **save the photo**, empty it in ChatGPT (**copy the words to ask with** gives you the request), then bring it back. plop. lines it up with your photo by itself, even if it comes back in another size or a little moved, and matches the colours. If it doesn't fit, plop. says so and doesn't use it.
- If the copy lost a strip at the edge, both the before and the after are trimmed to match.
- **Slide to compare** your photo with the emptied one before you go on.
- Photos you already set up stay ready. Press **clear things out** to empty them.

Different from the mockup:
- **undo** sits beside the brushes, and Ctrl+Z works on paint strokes too.
- If you press stop, or the copy doesn't fit, you go back to where you were.

Not in it: a door that stands open in the photo is still painted over with its wall.
- Spec 1.79. Room files go up to version 15. Older ones open as before; a backup is taken before the first change.

### 0.43.0 (A before and after for every room photo)
Built from the mockup you OK'd on 30 December.
- **New: before and after**, a button at the top of **photos** in a room. All the photos of the room are listed, and each one gets its own before and after.
- **Click the corners once per photo.** plop. asks for one spot at a time, with a little drawing of where to look and a magnifying glass. From those it works out exactly where you stood. The marks are saved, so when your design changes you only press reveal! again.
- **It checks your measurements.** If your photo says a door is taller than you typed, plop. tells you and offers to fix it with one press.
- **what's in front?** For a photo taken from outside the room, you show plop. where the room starts, and everything in front stays exactly as it is in your photo.
- **reveal! puts your design into the photo.** What you didn't change (a bare floor, a door) stays as it is in the photo. Products are at their typed sizes, in the photo's own light.
- **Slide or play** from before to after, then save them as two pictures or side by side. They go in the project's "deliverables" folder.
- "carry on designing" works here too. plop. tells you when the picture is ready.

Different from the mockup:
- plop. first asks **which wall is straight ahead?** It can't tell left from right without it.
- The pictures go in "deliverables", as the spec always said, not in "renders".

Not in it: plop. can't take away things that are already in a photo, so photos of an empty room work best. A door that stands open in the photo is painted over.
- Spec 1.78. Room files go up to version 14. Older ones open as before; a backup is taken before the first change.

### 0.42.0 (What it all costs, and design options)
Built from the mockup you OK'd on 30 December, with the favourite you asked for.
- **New: the cost sheet.** Press the total at the top of a room, or **cost sheet** on the project screen. It lists every product, tin of paint, roll of wallpaper, tile and metre of curtain with how many you need, the price for one and the total. Switch between **this room** and **whole project**.
- **Type prices right there.** Totals follow while you type, and the price is saved to that product everywhere. For paint, type the size of the tin and its price, and plop. works out how many tins (a tin is 4 litres until you change it).
- **New: a budget.** Type it at the top of the cost sheet. A striped bar shows how much is left, and the total at the top of the room says "82% of budget". Over budget, it turns orange with a "!".
- **New: save as excel.** A summary of each room, and a list of everything with pictures and links. It goes in the project's "deliverables" folder, and saving again never replaces an earlier file.
- **New: design options**, at the top of the list in a room. **try another option** makes a copy to play with. Products, paint, wallpaper, tiles, curtains and lights can differ in each; walls, doors, windows and sockets are shared. Every step can be undone.
- **Mark your favourite with the star.** Only your favourite counts in the project total and the budget, so you can look at the others freely.
- **compare** shows your options side by side: a picture of each from the view you have open, what each costs, the difference, and a list of only what's different.

What looks or works differently from before:
- **Your totals may go up:** wallpaper, tiles, wood, paint and curtains now count in them. Before, only placed products did.
- The total at the top of a room is a button now, and in a smaller window it stands on two lines.
- The list in a room starts with "design options", so the walls and products sit a little lower.
- **list with links** follows your options too: this room lists the option you have open, whole project lists your favourites.
- The project screen has a new **cost sheet** button. Project details also converts your budget and paint prices when you change currency.
- Spec 1.77. Room files go up to version 13 and project files to version 3. Older ones open as before; a backup is taken before the first change.

### 0.41.0 (Your products with their links, ready to copy)
- **A list of your products with their links, for your video descriptions (you asked on 30 December).** Press **list with links**, above the products in a room or at the top of a project, then **copy list**, and paste it into YouTube.
  - Each product's name is on one line with its link below. Two of the same lamp show once, as "(x2)". Wallpaper, tiles, wood and curtains are in the list too. Paint isn't.
  - Inside a room, switch between **this room** and **whole project**, which puts each room's products under its name.
  - Links come from "where it's from" on each product. If one is missing, paste it right into the list, and it's kept with that product for every room. A shop name you typed there stays.
  - A product with no link is pointed out and copied by name only. Untick anything to leave it out. Ticks start fresh each time you open the list.
  - Very long links (over 500 characters) can't be kept. plop. says so; a shop's share button often gives a shorter one.
- plop. never opens a link or goes online to check it.
- **What changes on screens you've already approved:** the new button, in both places. It only shows once a room uses something from your library.
- Room and library files don't change. Spec 1.74 (PROD-06).

### 0.40.0 (Feng shui and vastu hints, if you want them)
- **Settings has a new switch: feng shui and vastu hints (you asked on 30 December).** It starts off, and while it's off the room never mentions either. When it's on, choose both, vastu or feng shui.
- **The hints show beside the room, under the fit checks**, and change as you move things. For example: "the head of the Oak bed points north. vastu likes south best, then east." or "your feet point straight out of the door. slide the Oak bed 700 mm towards wall b."
- Each hint says which one it comes from, and has **show me**, **why?** and **not for me** (undo brings it back). At most three show at a time.
- They're only suggestions, so they never change "this layout works. nice."
- Vastu needs to know which way the room faces. If that isn't set, plop. asks and doesn't guess.
- **You can turn the north arrow on the plan by hand.** Drag it round; one undo puts it back. Clicking it opens the direction question in lights. This works with the hints off too.
- In settings, storage is now number 07, because the new section is 06.
- Room, project and library files don't change. The app's own settings file goes up to version 4; your choices carry over.
- Spec 1.75 (HARM-01).

### 0.39.1 (reveal! moves to the right)
- **The reveal! button is on the right now**, in the "logo look" you picked: the same lettering as the plop. logo, with a blue "!" that hops when you point at it.
- To make space, the **2d plan / 3d / side by side switch moved to the left** of the same row in the room screen. It stays on the right while you add a room.
- Spec 1.73. No change to your saved files.

### 0.39.0 (reveal!)
- **New: the reveal! button**, above the 3D view on the left. Press it and a striped curtain closes while plop. makes a realistic picture of your room: real daylight for the time of day you set, lamps, shadows, mirrors that reflect, and your products wearing their own photos. Then the curtain opens. ta-da!
- **Slide between your design and the picture.** "play before to after" slides the line smoothly by itself, and you can drag it by hand at any time.
- **From inside and from outside.** The first picture is exactly the view on your screen. The other one is one press away. "do it again at night" (or midday) makes the other time of day. Pictures already made stay ready until you go back to the room.
- **save the picture** puts it in your project's "renders" folder. Saving again never replaces an older one.
- **It takes a few minutes, and you don't have to wait.** "carry on designing" opens the curtain again and leaves a small progress bar. When the picture is ready it waits for you to press "show me", so it never interrupts you (in the mockup the curtain closed by itself). Leaving the room stops the picture.
- "picture quality for renders" in settings now does something: quick, good or best.
- **Everything is to scale.** Every product in the picture is checked against the width, depth and height you typed. That check found a mistake, now fixed: **products shaped from their photo could be drawn too shallow from front to back** (a 35 cm deep console was drawn 22 cm deep). You will notice some products looking deeper in the 3D view too.
- Only in the picture, plop. adds frames to windows and doors, panels and handles to doors, and doors to built-in cupboards. Light points don't show, because they are only marks.
- Not in it yet: a before and after from your own room photos. That is next. Products seen from a side you never photographed look simpler, and glass and chrome look less real.
- Spec 1.73. No change to your saved files.

### 0.38.0 (Prices follow your project's currency)
- **Changing a project's currency now converts its prices** (you said yes on 30 December). In project details, pick the new currency, type the exchange rate ("how many INR is 1 GBP?"), and see what every price becomes before you save. A ₹12,000 lamp at 120 becomes £100.
- **Undo** in the message afterwards puts the old currency back.
- In the room, prices and totals show in the project's currency. A product's details also show the price you typed: "£100.00 (₹12,000.00)". Your library keeps every price exactly as you typed it.
- **Fixed:** changing the currency used to say "this project has no prices yet" even when it did, and then quietly left those products out of the total.
- If a product is priced in a currency plop. has no rate for, the room's total now says "1 not counted" (just "+1" in a small window), and so does the message when you add it. Type the rate in project details and it joins the total.
- Not in it yet: wallpaper, tiles, paint and curtains still aren't part of the total. That comes with the cost sheet.
- Spec 1.72. Project files go up to version 2 (they keep your exchange rates). Older projects open as before; a backup is taken before the first change.

### 0.37.0 (Everything in lowercase, with a vibey period)
- **Every word plop. writes is lowercase now (you asked on 29 December):** buttons, headings, messages, hints, wall names (wall a), currency names, ready-made paint colours, dates and shortcuts (ctrl+c). Small headings that used to be in ALL CAPITALS are lowercase too.
- **What you type stays exactly as you typed it**, everywhere, also inside a sentence. Before, some sentences made the first letter of a product's name small.
- **Playful punctuation in headings and short messages; buttons stay plain.** The main new wording:
  - "in this room.", "your projects.", "your library.", "settings.", "paint.", "lights."
  - "this layout works. nice."
  - "create it now... or keep adding?"
  - "plop. another door! it's on wall a. undo takes it away."
  - "sofa's locked. it's not going anywhere."
  - "plop. Velvet armchair is in." (after adding a product to the room)
  - "plop. it's in your library. every project can use it now."
  - "nothing here... yet." (an empty library)
  - "saved. all good.", "found it!", "all walls painted. ta-da.", "left it is." and "right it is." (choosing between two colours)
  - "say cheese..." (above the camera), "got it. 1 picture added."
  - "hello. two quick things... then you're in." (the first time plop. opens)
- **Still with capitals:** units and codes (L, K, MB, INR, #F2E6D3) and the real folder name PLOP Projects.
- **Fixed: the button on library cards that opens edit, duplicate and delete had shrunk to a tiny blank box.** Since 0.34.0, when project cards got their new buttons, library cards lost theirs. It's now a "more" button, like on project cards. Clicking the card itself always opened edit.
- **Two small changes that follow from this:** a product name taken from a photo's file name keeps the file's own capitals ("arched-brass-mirror.jpg" gives "arched brass mirror"), and new names plop. suggests, like "room 2", are lowercase. Names already in your projects don't change.
- Room and library files don't change. Spec 1.70 (APP-12, APP-11.8).

### 0.36.0 (Drag the sides of doors and windows, and no more rooms made too soon)
- **Resize doors, windows and archways by dragging their sides in 3D (you asked on 29 December).** Click one and small squares appear on its sides and corners. Drag a side to change the width or height, or a corner to change both. The numbers on the right follow, and one Undo puts it back.
  - It stops at the ends of the wall, the ceiling and the next door or window. Doors stay on the floor. Dragging the middle still moves it. A locked one can't be resized this way.
  - It works in a finished room and while adding a room.
- **Create room now asks first (you said yes on 29 December):** "Create it now, or keep adding?", with the steps you haven't been to yet. Once you've been to every step, it doesn't ask.
- **The back button in a room says All rooms** instead of the project's name, so a project called Home no longer shows two Home buttons (you said yes on 29 December).
- **What changes on screens you've already approved:** the All rooms button, the small squares on a chosen door, window or archway in 3D, and the new question.
- Room and library files don't change. Spec 1.69 (OPEN-06, ROOM-00.6, APP-11.7).

### 0.35.0 (Copy and paste doors and windows)
- **Ctrl+C and Ctrl+V work for doors, windows and archways in a finished room (you asked on 29 December).** Click one, press Ctrl+C, then Ctrl+V, and another just like it appears beside it: same size, hinge side and way it opens, and its curtain if it has one. Press Ctrl+V again for more.
  - The copy is chosen straight away, so you can drag it, or click another wall to move a door there. To paste straight onto another wall, choose that wall in the list on the left first.
  - If the wall is full, the copy goes on the next wall with space, and a message says which. If no wall has space, plop. says so. Each copy is one Undo.
- **What changes on screens you've already approved:** short messages after copying and pasting. Ctrl+Z and Ctrl+Y now also work right after you click an option like Hinge side; before, you had to click somewhere else first.
- Room and library files don't change. Spec 1.68 (OPEN-05).

### 0.34.2 (Choosing an option no longer makes the page jump)
- **Fixed: choosing how a door opens could scroll the page down to a blank space (you spotted this on 29 December).** Each option has a small hidden part, and those were adding empty space below the page. It happened in the Doors and windows step while adding a room and in a finished room, with any row of options there, like Hinge side as well as Opens. All of them stay put now.
- Nothing looks different, and room and library files don't change. Spec 1.67 (APP-11.6).

### 0.34.1 (The crash fix, in the clearer room screen)
- **Fixed: typing new sizes in Edit product could blank the app** (your friend's report). Add product had the same fault, and a room holding a very small seat, table, bed or lamp (under about 15 cm wide or high, or 10 cm deep) could fail to open. Details are under 0.33.2 below.
- **Side by side in a small window now always puts the plan above the 3D.** It already did when the window was a bit taller. In a short one, Turn left, Turn right and Hide ceiling no longer fitted beside each other. Normal window sizes look the same as before.
- Room and library files don't change. Spec 1.66 (PROD-02.11, VIEW-01.8).

### 0.34.0 (The clearer room screen)
Built from the mockup you approved on 29 December, after your friend found paint and buttons hard to spot.
- **A row of named tools** runs across the top of every room: Add a product (red), Paint, Wallpaper, Tiles and wood, Curtains, Lights, Doors and sockets, Photos. The one you're using is filled in dark, and its options are on the right.
- **Every one of those panels starts the same way.** First **Where?** (a button for each wall, All walls, floor, ceiling), then **On wall A now** with what's there and an outlined **Take it off**.
- **Compare two colours** is its own step: the wall splits in half, both colours sit side by side, and each has **Keep this one**. It works on a bare wall too.
- **Twelve ready-made paint colours** to start from, above your own saved ones.
- **Curtains** have their own button, and you pick the window, door or archway from a list.
- **Home, back to the project, Library, Settings, Undo and Redo** are proper buttons with their names on, also inside a room. Library and Settings bring you back to the room, and Undo still works.
- **What changes on screens you've already approved:**
  - Paint, Wallpaper and Tiles and wood were tabs in the panel; they are now in the row. Clicking a wall keeps the tool you're using.
  - Add a product moved from the bottom right of the 3D view to the start of the row, and its list opens downwards. The small + beside it is gone; "Add a new product" is the last line of the list.
  - Turn left, Turn right and Hide ceiling are bigger buttons with their names (you once asked for these small). The wall you face reads "Wall A", not "A".
  - Lights, Which way it faces and Photos left the list on the left. Lights and Photos are in the row; which way the room faces is inside Lights.
  - The buttons for adding a door, window, fixed feature or socket are under Doors and sockets.
  - Clicking a window opens Curtains, with the window's measurements folded underneath. A door or archway has a Hang a curtain button.
  - A wall's measurements and How much to buy are folded away until you open them; the litres, tiles or rolls show on the fold.
  - "This wall / All walls / Part of this wall" became the Where? buttons, plus Whole wall / Part of it. "This wall only" (which took a tile off the other walls) is gone: take it off each wall instead.
  - "HEX code" is now "Colour code", "Pick a colour" is "Any colour", "No paint" and "Take the curtain down" are both "Take it off".
  - Picking a paint colour for a wall that has wallpaper or tiles all over takes them off, says so, and Undo brings them back.
  - The list on the left is called "In this room", shows a dot of each surface's colour, and has the walls open. "Click anything to see it" is gone.
  - Buttons that looked like plain words have outlines everywhere in the app, and outlines of boxes and choices are darker. A picked choice is solid blue with white words.
  - Project and room cards have an Open button and a More button instead of three dots. "← All projects" became Home.
  - On a small window the bar shows the room's total only.
- Room and library files don't change. Spec 1.65 (VIEW-06, APP-11, FIN-10, FIN-01.3, FIN-01.6, FIN-01.7).

### 0.33.2 (Typing new sizes no longer crashes)
- **Fixed: typing new sizes in Edit product could crash plop.** The picture follows your typing, so typing 1200 passes through 1. At a size that small, some furniture (seating, tables, beds and lamps left on the Box shape, and lamps in Lighting) sent the cartoon drawing round in circles until the app went blank. Add product had the same fault.
  - The same fault could stop a room from opening if one of those products was saved smaller than about 15 cm, such as a slim lamp. That's fixed too, and nothing in your files was harmed.
- Nothing else changes. Spec 1.66 (PROD-02.11).

### 0.33.1 (Click a wall to pick it in finished rooms too)
- **Click a wall to pick it, in finished rooms too (you asked on 29 December).** While a door, window, fixed feature or socket is open in the panel, clicking another wall in 3D or on the plan picks it in the Wall list and moves the thing there. Which way does it face (now in Lights) works the same way.
  - A short message says where it went, and one Undo puts it back. Something locked stays put, and the message says how to unlock it.
- **What changes on screens you've already approved:** with one of those open, clicking another wall no longer opens that wall's own panel. Clicking the wall the thing is already on still does, and so does any wall when nothing like that is open. With Lights open, clicking a wall picks it in Which way does it face; to paint it, press Paint first. A window opens Curtains now, so open its Window measurements to move it this way.
- Room files don't change. Spec 1.64 (ROOM-08.8).

### 0.33.0 (Columns anywhere, and Centre it for beams)
- **Columns can stand anywhere in the room (you said yes on 29 December).** Drag a column in 3D or on the plan, or type how far **Out from that wall** it is. It stops at the walls, and goes flush when you drag it close to one.
- **Centre it** in a beam's measurements puts the beam in the middle of the ceiling: the same gap at both ends and on both sides. One Undo puts it back.
- **What changes on screens you've already approved:** Out from that wall in a column's details, and its Depth no longer says "(out from the wall)"; the Centre it button in a beam's details ("In the middle." once it's there); a few words about columns in the Fixed features step. Choosing a column no longer turns the 3D view, and dragging a column to a wall beside its own no longer turns it: choose another Wall for that. A column out in the room always shows in 3D.
- Room files don't change. Spec 1.63 (FIX-01.4, FIX-01.5).

### 0.32.0 (More from your friend: lamps, walls, curtains, browsing)
- **Hanging lamps go anywhere on the ceiling.** In 3D a pendant now follows your pointer across the ceiling, up to the walls. Before, plop. was following your pointer on the floor, so pointing up at a lamp hardly moved it.
- **Walls are solid.** A product stops flush against the wall when you drag it further, and slides along it. The arrow keys, typed positions, turning and copies stop at the walls too. Holding Alt still turns snapping off, but not the walls.
- **Curtains are made from fabric, like wallpaper and tiles.** Curtain is no longer a shape in Add product. Type a curtain name there and plop. offers **Make a curtain fabric** with the photo filled in. Search "curtain" in a room and it lists the windows, doors and archways to hang one on.
  - Curtains you already saved as products stay in your library and rooms exactly as they were. Their details offer to make a fabric from their photo.
- **Browse your products.** The Add a product list starts with **Browse all with pictures**. It opens a page of photos with search and categories. Click one for a closer look with its turning cartoon, then **Add to room**.
- **What changes on screens you've already approved:** the yellow Browse all button at the top of the Add a product list; the Curtain shape gone from Add product; the curtain notes in Add product, Add many and an old curtain's details; a copy steps to whichever side has room; a product turned beside a wall moves in to fit; things dragged from the list into 3D land on the ceiling or wall under the pointer; mirrors and art dragged in 3D follow the pointer more closely.
- Products already through a wall in an older room stay put until you move them. Room and library files don't change. Spec 1.62 (PLACE-05.7, PLACE-02.7, FIN-09.14, FIN-09.15, PROD-04.4).

### 0.31.0 (Your friend's first four points)
- **Beams go anywhere on the ceiling.** Drag a beam to the middle in 3D or on the plan, or type how far **Out from that wall** it is. While you drag in 3D, plop. shows the space on each side. **Runs along** chooses which way the beam runs. Once a room is made its fixed features are locked as before, so choose Unlock to move first.
- **Click a wall to pick it.** While adding a room, click a wall in the 3D view or on the plan, and the door, window, feature or socket you're working on moves to that wall in the form too. With nothing selected, the next thing you add starts on the wall you clicked.
- **Take a picture** under Add photos, while adding a room and in the room's Photos. It uses this computer's camera (the back one first on a tablet). The camera is on only while that box is open, and pictures stay on your computer.
- **Which way the room faces.** The Shape and size step now asks which way any one wall faces, and plop. works out the rest. The daylight uses it, a small north arrow shows on the plan, and you can change it later from **Which way it faces** in the room's list.
- **Glass or balcony doors.** A door can be Solid or Glass or balcony. A glass one lets the sun in by time of day, like a window.
- **What changes on screens you've already approved:** the direction question in Shape and size; Kind of door in a door's details; Out from that wall and Runs along in a beam's details; the Take a picture button; a sentence in the steps about clicking a wall; Which way it faces in the room's list and in the room card's Details; the north arrow once a direction is set; the direction question in the Lights panel can now be answered for any wall. Beams always show in 3D, also when the wall beside them is cut away, and choosing a beam no longer turns the 3D view. Picking another wall in the form never lets a thing run past that wall's end.
- Room files move to version 12. Older ones open as before. Spec 1.61 (FIX-01.3, ROOM-06.3, ROOM-08.7, ROOM-09, OPEN-01.3, LIGHT-02.7).

### 0.30.0 (Drag the edges of part of a wall)
- **Drag the edges of a part-wall area in 3D (you said yes on 26 December):** click a wall that has tiles or wallpaper on part of it, and the area shows a blue outline with small squares. Drag an edge to move just that edge, or a corner to move two. The opposite side stays where it is.
  - It moves in 1 cm steps and goes right to the wall's ends, the floor or the ceiling when you get close. The size shows while you drag, the boxes on the right follow, and the tiles are laid again at true size as you go. One drag is one Undo.
- **What changes on screens you've already approved:** the blue outline and squares on the area while its wall is selected. Nothing else.
- Spec 1.60 (FIN-05.7). Room files don't change.

### 0.29.0 (Flowers in vases)
- **Flowers for your vases**, as you agreed on 18 December. Click a vase in a room and its details now start with **Flowers**: No flowers, Roses, Tulips, Daisies, Leafy stems or Pampas. Then a **Size** (Small, Medium, Tall) and a **Colour** (seven swatches, or any colour with the picker).
  - They're drawn by plop. in the same cartoon style, standing in the vase's opening and sized to it. A narrow neck holds fewer stems. They move, turn, copy and stack with the vase, and clicking them picks the vase.
  - Each vase keeps its own flowers, so the same vase can hold roses in one room and pampas in another. Every change can be undone and is saved with the room.
  - Anything with vase, jar, jug or bottle in its name (or its notes) shows the Flowers section. Any other Decor product has a small **Add flowers** button.
  - Flowers have no price, so they stay out of the totals. They never cause a "things to check" warning.
- **What changes on screens you've already approved:** the Flowers section in a vase's details, the Add flowers button in other Decor products' details, and a small flower on a dressed vase on the 2D plan.
- Room files move to version 11. Older ones open as before. Spec 1.59 (PLACE-11).

### 0.28.0 (Part of a wall and two-tile designs, step 3 of paint and lighting)
- **Part of a wall**, as in the step 3 mockup you approved. On a wall with a tile or wallpaper, **Where** now has a third choice, **Part of this wall**. It moves the tile or wallpaper into an area and the rest of the wall shows its paint again.
  - The area starts as a half wall: the wall's whole width, from the floor up to 1.2 m. Type its **Width**, **Height** and **From the floor** in any unit. **From the left corner** (as seen from inside the room) is one extra box that wasn't in the mockup. It lets a splashback start part way along the wall. The area never grows past its wall.
  - The area has its own laying design and direction. In 3D it shows on the wall at true size, with doors and windows drawn over it.
  - **This wall** spreads it over the whole wall again, **All walls** puts it on every wall, and **Take it off** removes the area. The list shows "Wall A (part)".
  - **How much to buy** counts the area on its own, leaving out any window or door inside it. The wall's paint now leaves the area out.
- **Two tiles in one design**, also from the mockup (you said yes on 17 December). A tile on a wall, the floor or part of a wall has **Just this one**, **Checkerboard** or **Border**. The second tile starts as the first other tile in your library, and **Change** lets you pick another or add your own.
  - A checkerboard swaps tile every other piece. A border is one row of the second tile round the edge. Both are laid straight, in the first tile's size, so picking a laying design such as Herringbone goes back to Just this one.
  - **How much to buy** shows each tile on its own line, with its own boxes and price.
- **What changes on screens you've already approved:** the Where chips on a wall gain Part of this wall. Tiles gain the Two tiles in one design chips. The amounts now name the tile ("528 tiles of Green zellige").
- **Not in this build yet:** dragging the area's edges on the wall in 3D (the mockup mentions it; for now you type the sizes, and it's listed as an idea to agree). Areas on the floor or ceiling, shapes other than rectangles, and more than one area on a wall come later. Flowers in vases are next.
- Room files move to version 10. Older ones open as before. Spec 1.58 (FIN-05.4 to 05.6, FIN-04.3 to 04.5).

### 0.27.0 (Curtains, step 3 of paint and lighting)
- **Curtains on windows, doors and archways**, as in the step 3 mockup you approved. Click a window (in the room or the list) and its details now start with a **Curtain** section, with its measurements below as before. Pick a fabric from your library, or **+ Add your own** to add a photo of the fabric with its width and price a metre.
  - **Layers:** Single or **Double** (your idea). A double curtain has a back layer, such as a white sheer, hanging straight across on its own rod behind the front fabric.
  - **Panels:** A pair or One panel. **Hang:** Flowing or **Tied back**.
  - **Length:** quick buttons (To the sill, Below the sill, To the floor; for a door: Door height, Just above floor, To the floor), or type the exact length from the rod. **Rod width** can be typed too.
  - **Rod** and **Rod ends** from your library (Add a sample now has Curtain fabric, Curtain rod and Rod ends), or a plain rod.
  - **How much to buy:** the rod (the window plus 15 cm each side, hung 15 cm above it), metres of fabric gathered to twice the width with hems, the back layer's fabric, and a rough cost.
  - **Take the curtain down** removes it. Every change can be undone and is saved with the room. The list shows "(curtain)" beside a window that has one, and removing a window takes its curtain with it.
- **In 3D, curtains hang in soft gathered folds** in your fabric's photo, a little fuller at the hem, not flat like a rug (your words). Tied back, each side is gathered in about two thirds down with a little fabric tie and flares out below it. Rods and ends take their colour from their photos.
- **What changes on screens you've already approved:** a window's, door's or archway's details now start with the Curtain section. The free-standing Curtain shape for things like room dividers is unchanged (you said yes to keeping it).
- **Not in this build yet:** curtain costs in the running total (that comes with costs), part of a wall, and two-tile designs. Flowers in vases come after these, once you've answered the questions about them.
- Room files move to version 9. Older ones open as before. Spec 1.57 (FIN-09).

### 0.26.0 (Wallpaper, tiles and wood, step 3 of paint and lighting)
- **Wallpaper, tiles and wood**, as in the step 3 mockup you approved. Click a wall, the floor or the ceiling and its details now start with tabs: **Paint**, **Wallpaper** and **Tiles and wood** for a wall; **Tiles and wood** and **Paint** for the floor; **Paint** and **Wallpaper** for the ceiling. It opens on Paint, as before, unless the surface already has wallpaper, tiles or wood.
  - **From your library:** the samples you've added, each with its photo and the size of one piece, and **+ Add your own**.
  - **Add a sample** (the short Add product you said yes to): a photo of the real tile, plank or wallpaper (drop it, paste it with Ctrl+V or click to choose), what it is (Tile, Wood or Wallpaper), the size of one piece (a wallpaper roll's width, length and pattern repeat), a name and a price (per tile or plank, per box with how many are in it, or per roll). It's saved to your library and goes straight onto the surface you added it from.
  - **In 3D the surface wears your real photo, repeated at its true size**, laid piece by piece: tiles with light grout lines, planks with thin joints (each plank a touch lighter or darker, like a real floor). Tiles and wood have a soft sheen; wallpaper is matte.
  - **Where:** This wall or All walls (in one step; This wall afterwards keeps it on this wall only).
  - **Laying design:** Straight, Brick, Herringbone and Diagonal for tiles; Straight, Brick and Herringbone for wood; Straight and Half-drop for wallpaper. **Horizontal** or **Vertical** for tiles and wood.
  - **How much to buy:** tiles or planks by area plus 10% (15% for herringbone and diagonal), in boxes when sold by the box; wallpaper rolls counted drop by drop with the pattern repeat, leaving out doors and windows that fill a whole drop. Every surface with the same sample is counted together ("for walls A, B, C and D"), with the price.
  - **Take it off** brings the paint back. Every change can be undone and is saved with the room.
- **In the library**, samples have their own **Finishes** filter and show the size of one piece; clicking one opens Add a sample to edit it. They aren't offered in the room's Add a product box.
- **What changes on screens you've already approved:** the Paint section now sits under the tabs (it's the same Paint panel). The floor's "Flooring is chosen later, with finishes." note is gone, because flooring is here now.
- **Not in this build yet:** part of a wall (FIN-05), two tiles in one design (checkerboard and border), and the tile and wallpaper amounts in the running total (that comes with costs). Curtains are next, in 0.27.0.
- Room files move to version 8 and the library file to version 6. Older ones open as before. Spec 1.55 (FIN-03, FIN-04.1, FIN-04.2, FIN-03.5); curtains look flowy and gathered with a little tie for tied back (FIN-09.10), in your words.

### 0.25.0 (Lights and time of day, step 2 of paint and lighting)
- **Lights**, as in the mockup you approved. Anything in your library's **Lighting** category, or drawn as a lamp, is now a light.
  - A new **Light** heading in the list on the left has **Lights and time of day**. It opens the **Lights** panel: every light in the room with its brightness, warmth and an on/off switch, plus **All lights on** and **All lights off**.
  - Click a light in the room and its details now start with a **Light** section: an on/off switch, **Brightness** in lumens and **Warmth** (Warm, Soft, Neutral, Daylight).
  - A new light starts on and Warm: 800 lm if it hangs from the ceiling, 450 lm for a floor lamp (1 m or taller), 300 lm otherwise. The bulb belongs to that light in that room.
  - A light that's on shows a soft glow at its bulb and a warm pool of light on the walls, floor and products around it.
- **Time of day:** a box in the 3D view with a slider from 6 am to 11 pm and Morning, Midday, Evening and Night buttons. The room always opens at Midday. The time isn't saved and isn't an undo step, because it's a way of looking at the room rather than a change to it.
  - In the morning and evening the light is warmer, and lamps show more as it gets darker. At night only your lamps light the room, with a faint moonlight so you can still see the outlines. Windows are bright by day and deep blue at night.
  - **Which way does wall A face?** (N, NE, E, SE, S, SW, W, NW) is in the Lights panel, set once per room. The sun rises in the east, is in the south at midday and sets in the west, so a window that faces the sun gets a patch of sunlight coming in. Until you set it, plop. takes wall A as facing north and says so. The panel also says which way each window faces.
- **Finishes now look different:** chalk is completely flat, matte nearly flat, eggshell and satin have a soft sheen, and gloss shows a clear shine where light bounces towards you.
- **What changes on screens you've already approved:** the room is now lit. At Midday, with no lamps on, it looks the same as before (checked colour by colour; walls, floor and ceiling are within one or two shades). Lamps add a little light even at midday, and a sunny window adds its patch of sun. When the 3D view is narrow (side by side), the Time of day box sits at the top left so it never covers the Add a product box or the turn buttons.
- Not in this build yet: shadows (they're the heaviest thing for the Surface; we'll look again with Reveal), curtains, wallpaper, tiles and wood (step 3).
- Room files move to version 7. Older rooms open as before. Spec 1.51 (LIGHT-01 to LIGHT-03); curtains (FIN-09) are planned for step 3, in your words.

### 0.24.1 (Paint fixes from your try of 0.24.0)
- **The colour picker now works every time (you found this).** In 0.24.0 it only took the first colour you picked; after that, picking another colour did nothing. Cause: the picker was quietly swapped for a fresh copy after each pick, and the fresh copy wasn't listening. It now stays the same picker, so every pick paints straight away, on any wall, the floor or the ceiling.
- **Use on all walls and No paint:** both worked once a colour had been typed, but because the picker stopped after one pick, it looked as if they did nothing. Checked again on their own: Use on all walls paints every wall the colour you see, and No paint takes the wall back to its own colour. A new test now picks three colours in a row, uses Use on all walls and No paint, and fails if any of them stop working.
- **Finishes don't look different in 3D yet:** that's expected for now. The 3D room has no lights yet, so chalk, matte and gloss can't shine differently. The sheen arrives with lights and time of day (step 2, next). The finish you choose is already saved and used for the litres.
- Nothing else changes. Spec unchanged (FIN-01.1, FIN-01.4, FIN-01.5).

### 0.24.0 (Paint, step 1 of paint and lighting)
- **Paint any wall, the floor or the ceiling**, as in the mockup you approved. Click it in the 3D view or in the list on the left; its details now start with a **Paint** section, with its measurements underneath (under a new "Measurements" heading).
  - Pick a colour with the colour picker, or type a HEX code (#F2E6D3, F2E6D3 or #abc all work), and give it a name.
  - **Favourites:** ☆ saves the colour; click a favourite to use it. They're kept with your library, so every project has them. Right-click a favourite to forget it.
  - **Finish:** chalk, matte (to start with), eggshell, satin or gloss.
  - **How much paint:** litres for the wall (doors and windows left out), with coats (2 to start with) and how much a litre covers (10 m² to start with) that you can change, plus 10% extra.
  - **Use on all walls** paints every wall the same in one go. **Compare a colour** splits the wall in 3D between your colour and another one, with big swatches side by side; **Use this one** keeps the other colour. **No paint** takes the paint off.
  - Every paint change can be undone, and it's saved with the room.
- Not in this build yet: the finish's sheen in 3D (it comes with real lights, step 2), wallpaper, tiles and wood (step 3), drawn areas on a wall, and rounding litres to tin sizes (with costs).
- Room files move to version 6 and the library file to version 5. Older ones open as before. Spec 1.50 (FIN-01, FIN-02); FIN-03 to FIN-05 rewritten in your words; two products in one design (FIN-04.3) planned.

### 0.23.0 (Tidy in Add many, and no more dotted line on cartoons)
- **Tidy the cut-out in Add many (you said yes):** each row in Add many has a small **✂** button beside its extra photos, once it has a front or side photo. It opens the same Tidy the cut-out screen as Add product, for that row's photos. **Use this cut-out** keeps your choices with that row, and **Add all** saves them with the product. Back on the list, you're where you left off, and the ✂ turns green to show that row was tidied.
  - The turning cartoon on that screen uses the row's typed size; until a size is typed it uses a stand-in size, so its proportions still follow the photo.
  - Duplicating a row copies its choices. Choosing a new photo for a row, or removing one, forgets that photo's choices (same as Add product).
- **No more dotted line on round cartoons (known issue from 0.22.0, fixed):** the faint dark dotted line down the middle of round cartoons, and the little dark ticks near their edges, are gone. They were bits of the ink outline poking through where the shape had small ridges. The outline is now pushed out along a softened direction, and the cartoon's front and back are smoothed a little in depth too, so it shows only round the edge. Sizes are unchanged. Products already in your library look cleaner by themselves.
- Nothing else changes. Spec 1.49 (PROD-02.9.1, VIEW-05.18).

### 0.22.0 (Tidy the cut-out, and clean cartoon outlines)
- **Tidy the cut-out:** a new **✂ Tidy the cut-out** button on the Photos step of Add product and Edit product, once there is a front or side photo. It opens the photo split into pieces, with plop.'s own guess already done: kept parts are bright, left-out parts are faded with tomato stripes, as in the mockup you approved.
  - Click a piece to keep it or leave it out; drag across the photo to do many at once. The piece under the pointer is outlined in blue.
  - **Big pieces / Small pieces** changes how big a piece is.
  - **Draw a box**: drag a box round the product; everything outside is left out and plop. looks again, only inside your box.
  - **Undo** (or Ctrl+Z) steps back one click, drag or box. **Start again** goes back to plop.'s own guess.
  - On the right, **Your cartoon** (the turning cartoon) and **The cut-out** (on a checkered background) update as you click.
  - **Use this cut-out** keeps your choices; they're saved with the product when you save it, as a few clicks, not as a new picture. Every room using the product shows the tidier cartoon.
  - Choosing a new photo, or removing one, forgets that photo's choices.
- **Cleaner cartoon outlines (your ask):** every cartoon shaped from a photo now has a smooth, well-defined edge instead of jagged steps. Specks are dropped, small nicks and small holes (a shine, a reflection) are filled, and the edge is smoothed into clean curves. The size stays exact. Big holes, like a jug's handle, stay. This changes how products already in your library look (smoother), with nothing to do.
- **Truer cartoon colours:** the cartoon's flat colours now come from the product only, not from the wall or plants behind it, so a red vase in front of green plants stays red.
- **Mirrors keep their glass:** a mirror's outline never has a hole in the middle.
- Different from the mockup: the cartoon on the right is the real turning 3D cartoon (the mockup had a flat stand-in), and it updates a moment after you stop clicking.
- Not in this build: a Tidy button on each Add many row (asked you yes or no).
- The library file moves to version 4. Older libraries open as before. Spec 1.48 (PROD-02.9, PROD-02.10, VIEW-05.17); decisions 34 and 35.

### 0.21.0 (cleaner cut-outs from busy photos)
- **Busy photos come out right:** when a product photo was taken at home, plop. now cuts the product out much more cleanly before making its cartoon. Walls with light and shade, wooden or tiled floors, the shadow under the product and other furniture or plants poking in at the edges are left out, so the cartoon gets the product's own outline and colours. Nothing to do differently; products already in your library update by themselves.
- See-through glass (like a glass table top against a pale wall) can't be told apart from the wall, so it may be left out of the shape. The ready-made table top still shows.
- Spec 1.46 (PROD-02.8); decision 33. Two ideas are proposed for a yes or no: draw a box around the product (PROD-02.9), and see the cut-out in Add product (PROD-02.10).

### 0.20.1 (Keerthi's asks: sizes in any unit, duplicate rows, raise a mirror by dragging, lock products, open rooms in 3D)
- **Type sizes any way you like in Add many:** 54", 54 inches, 4 ft 6, 137 cm, 1.37 m or plain 1372. Press Enter or click away and the box shows the size in millimetres straight away (1372 mm), so you can check it. Something plop. can't read stays as you typed it and is pointed out when you press Add all.
- **Duplicate a row in Add many:** a new button under the × on each row copies that product right below it (same photos, name, category, sizes and price), so the same product in another size is quick to add. Library cards already had Duplicate in their ⋯ menu.
- **Drag a mirror higher or lower in 3D:** in the 3D view, mirrors, art, curtains and wall lights now follow the pointer up and down their wall as well as along it. The readout shows the height off the floor. On the 2D plan (seen from above) they still slide along the wall; you can type the height in the details.
- **Lock a product in place:** a new **Lock in place** button in a product's details, like doors and features have. A locked product won't move when dragged or nudged with the arrow keys (a short note says it's locked), and its position boxes are greyed until you press **Unlock to move**.
- **Rooms open in 3D:** opening a room now shows only the 3D view. 2D plan and Side by side are still one click away at the top. The add-a-room steps still show both side by side.
- Spec 1.45 (PROD-05.6, PROD-05.7, PLACE-05.6, PLACE-02.6, VIEW-01.11).

### 0.20.0 (put things on top of other things)
- **Things go on tables:** drag a vase, candles or a box over a table, sideboard, shelf, bed or box, and it goes on top: its height becomes the top of the table, and the readout says "On the oak table". Drag it off and it goes back on the floor. Dropping a product from the library straight onto a table does the same. Sofas, chairs, lamps, plants, curtains, cushions, rugs, mirrors and art don't take things on top.
- **They travel together:** moving, turning or raising the table (drag, arrow keys or typed numbers) takes everything on it along, including things on things (a tray with candles). Duplicating it copies what's on it too, and the copy goes right beside the original instead of overlapping it.
- **Removing a table with things on it asks first:** "Remove them too" or "Keep them". Keep them puts them down where they were, lower by the table's height.
- On the 2D plan, things on top are drawn over the table, so you can still click them. Stacked things never get overlap warnings.
- The cartoon preview in Add product is drawn more lightly (about 20 pictures a second), so the form stays quick on computers without a strong graphics chip. It looks the same.
- Nothing new is saved in room files (plop. works out what sits on what from the heights), so no file upgrade. Spec 1.44 (PLACE-09); decision 32.

### 0.19.0 (hang things on walls and ceilings)
- **Wall things hang on walls:** mirrors, wall art, curtains and wall lights now go flush on the nearest wall when you put them in a room, facing into the room. Mirrors and art sit with their middle at gallery height (1450 mm), wall lights at 1700 mm, curtains just under the ceiling. Drag them (or use the arrow keys) and they slide along the walls, staying flush.
- **Ceiling things hang from the ceiling:** pendants, chandeliers, ceiling lights and fans touch the ceiling, hanging down by their height.
- **Sits on: Floor / Wall / Ceiling** in a product's details, to change where it goes. The height box still works as before; typing a new position for a wall thing puts it on the wall nearest that spot.
- Curtains hang behind a sofa without an overlap warning (they're fabric), but still warn if they cover a picture.
- Room files move to version 5. Older rooms open with everything on the floor, as before. Spec 1.43 (PLACE-05); decision 31.

### 0.18.0 (Add many products, cartoon preview)
- **Add many products:** a new **Add many** button in the Library, beside Add product. Pick (or drop, or paste) as many photos as you like; each one becomes its own product, all on one page, one below the other. Each row has its photo, small **+** boxes for side, back and top photos, then name, category, width, depth, height and price. Names come from the file names (camera names like IMG_2041 are left for you to type), and the name picks the category. **Add all to Library** adds them in one go.
- Different from the mockup: the Add all button is always pressable. Pressing it with rows still missing a name or size marks those rows in orange and takes you to the first one, instead of the button being greyed out.
- **Cartoon preview in Add product:** a small "In your room" card in the corner of the preview shows the product's cartoon turning slowly, so you can check its shape and colours before saving.
- Adding many photos is quicker behind the scenes: plop. remembers each library photo's fingerprint instead of re-reading every photo for every product.
- Spec 1.42 (PROD-05, VIEW-05.15).

### 0.17.0 (more shapes and your own categories, Keerthi's ask)
- **New shapes in Add product:** Mirror, Wall art, Plant, Curtain and Cushion. A mirror is a framed pale silvery glass with a cartoon shine; wall art shows its photo inside the frame; plants get a pot and a leafy bush; curtains hang in soft pleats from a rod. Typing "mirror", "print", "curtains", "cushion" or a plant's name picks the shape and Decor for you.
- **Your own categories:** pick **+ New category…** at the end of the category list in Add product, type a name, press Add. It shows in the Library's filter row; pick it there to **Rename** it or **Remove category** (its products move to Other).
- Mirrors, art and curtains stand on the floor for now; hanging them on walls comes next.
- The library file moves to version 3. Older libraries open as before. Spec 1.41 (PROD-02.6, PROD-02.7); decision 30.

### 0.16.3 (door check fix, Keerthi's report)
- **Fixed:** "in the way of the door" showed for products that were clear of the door's swing on the plan. The check used a square in front of the door; it now uses the same quarter circle the plan draws, so it agrees with what you see.
- Spec 1.39 (FIT-03.2). Also in the spec: feng shui and Vastu hints agreed for later (HARM-01).

### 0.16.2 (paste photos, Keerthi's ask)
- **Paste photos into Add product:** copy a picture (right-click > Copy image on a shop page, or copy a photo file) and press **Ctrl+V** on the photos step. It goes into the next empty slot, front first.
- A new small line under the photos step's intro says so: "Copied a photo? Press Ctrl+V to paste it in."
- **Edit product from the room:** a selected product's details now have an **Edit product** button (photos, size, price, notes). Save, and the room shows the change straight away. Add a side photo this way and its cartoon gets its true depth.
- Spec 1.36 (PROD-01.9, numbered PROD-01.8 at the time; PROD-03.8).

### 0.16.1 (undo while adding a room, Keerthi's ask)
- **Undo and Redo while adding a room:** two buttons in the steps list (above Cancel), plus Ctrl+Z and Ctrl+Y as on the room screen. They take back shape, sizes, ceiling, doors and windows, features, sockets and photos. A quick run of changes (typing a number, dragging a wall) undoes in one go.
- Spec 1.35 (APP-02.5).

### 0.16.0 (open sides, your pick)
- **Rooms can have an open side.** When a wall-by-wall room doesn't close, the message now has **Leave this side open**. The dotted side then has no wall, the floor reaches it, and the room can be made. Your three-wall entry space works now.
- While adding the room, a calm note says the side is open, with **Don't leave it open** to undo. On the plan the open side is a soft grey dotted line (the red one still means "this doesn't close yet").
- Room files move to version 4. Older rooms open as before (they have no open side).
- Spec 1.34 (ROOM-03.7).

### 0.15.1 (Keerthi's entry space)
- **Drag walls in the add-a-room plan:** in the shape step, grab a wall on the 2D plan and slide it in or out. The walls either side get longer or shorter, corners keep their angles, and the lengths in the boxes update as you drag. Works for rectangles and wall-by-wall rooms (L-shaped rooms are changed by typing). The preview's caption now says "Drag a wall to move it."
- **Fixed:** a wall-by-wall room that doesn't close (like your three-wall entry space) had its floor cut into a triangle in 2D and 3D. The floor now runs along every wall and across the dotted gap.
- Spec 1.33 (ROOM-03.6, ROOM-03.3).

### 0.15.0 (cartoons shaped from your photo, Keerthi's ask)
- **Products are now shaped from their own photo.** PLOP removes the plain background, keeps the product's outline and grows it into a rounded 3D shape at its exact size. Your leopard table is now a cartoon leopard holding a round top, not a four-legged table.
- **The cartoon wears the photo itself** in a few flat, slightly brighter colours, so spots, prints and stripes stay, with the soft shading and ink outline as before.
- **A side photo shapes it from the side too.** Without one, sofas, chairs, beds, shelves and storage take their side view from their ready-made shape (so a sofa's back stays at the back); other things are as deep as they are wide.
- Products with no photo, rugs, and very flat things keep the ready-made shapes from 0.13.0.
- **Cartoon colours:** a product shaped from its photo shows just one swatch (Main). Picking a colour paints the whole shape that colour; **Use photo colours** brings the photo back.
- Every product with a photo looks different from 0.14.0. That's the change you agreed.
- **Not in this build yet:** background removal for busy photos (photos taken at home work when the wall and floor are plain), Reveal.
- Spec 1.32 (VIEW-05.16; the pedestal table idea VIEW-05.14 is replaced by this).

### 0.14.0 (pick cartoon colours; the name chooses the shape)
- **Your side table is a table now:** when a product's shape is left on Box, PLOP reads its **name** (then its notes) for words like "side table", "sofa", "lamp", "rug", "bookcase" and uses that cartoon shape. Before, a Box product took its shape from the category, which starts on Seating, so your leopard side table became a chair. Products already in your library are fixed too, nothing to redo. A shape you pick yourself always wins.
- **Add product picks the category from the name** as you type it ("Leopard side table" sets Tables), until you choose a category yourself.
- **Cartoon colours:** select a product in the room and its details show its cartoon colours as round swatches (only the ones its shape uses: Main, Second, Trim, Light, Frame). Click one to pick a colour; the 3D cartoon changes as you pick. **Use photo colours** goes back. Picked colours are saved with the product in your library, so every room shows them. A picked Main colour replaces the photo's pattern.
- The library file moves to version 2 (to keep picked colours). Older libraries open as before and are upgraded the next time something is saved, with the old file kept in the library's backups.
- Spec 1.31 (VIEW-05.12, VIEW-05.13; VIEW-05.14 pedestal table and VIEW-05.15 Add product preview are Proposed, waiting for your yes/no).

### 0.13.1 (Keerthi's asks: new products from the room, better cartoons)
- **New product from the room:** a small **+** inside the Add a product box (and **Add a new product** at the bottom of its list) opens the Add product steps without leaving the room. When you save, the product goes into your library and straight into the middle of the room, selected. Cancel takes you back to the room as it was.
- In narrow spaces the Add a product box hides its magnifying glass and "/" hint so the words fit.
- **Cartoons for products left as "Box":** a product whose shape was left on Box (the default) now gets a furniture shape from its category (a Seating product becomes a sofa or armchair, Tables a table, and so on). Before, these stayed plain blocks, which is likely why your products didn't look converted.
- **Photos taken at home:** the wall and floor around the product are now left out when reading its colours, so the cartoon takes the product's colours, not the room's.
- Spec 1.30 (PROD-04.3, VIEW-05.10, VIEW-05.11).

### 0.13.0 (cartoon products, Keerthi's idea)
- **Products in 3D are now cute cartoon versions of themselves** instead of boxes with photos stuck on: rounded shapes with soft shading and an ink outline, like the approved mockup.
- Each shape is built for the product's shape: **sofa** (seat, back, arms, cushions, an accent cushion, legs), **chair** (an armchair when deep and low, otherwise a dining chair), **table**, **bed** (headboard, mattress, duvet, pillows), **shelf**, **floor lamp**, **rug**, **round** and **box**.
- **Always true to size:** every cartoon fills exactly the product's typed width, depth and height.
- **True colours:** the main colour, a second colour, the dark trim (legs) and the light colour (shades, bedding) are read from the product's front photo, ignoring its white background. Shelf frames take the colour round the photo's edge.
- **Patterns:** if the middle of the photo is patterned (stripes, dots, prints), that patch is repeated over the fabric. Rugs show their own top photo (or front photo).
- **Retro colour grade:** colours get a gentle lift in brightness and colour, but stay the same colour.
- Products without photos get a cheerful colour for their category.
- The outline turns blue when a product is selected and orange when it has something to check.
- The room itself (walls, floor) looks as before; real paint and floors come with finishes.
- **Not in this build yet**: changing a product's cartoon colours by hand, background removal, Reveal.
- Spec 1.29 (VIEW-05).

### 0.12.1 (quieter 3D controls, Keerthi's ask)
- The **"Facing wall" banner** under the 3D view is now a small button in the **bottom right corner**: two rotate arrows with the wall letter between them.
- **Show ceiling** sits right beside it as a small **Ceiling** switch.
- The **find box** moved from the top bar to just left of those two buttons, and now says **Add a product**. Its results open upwards. With only the 2D plan showing, it sits in the plan's bottom right corner instead. Press **/** to jump to it, as before.
- When the box is narrow, the little "/" hint inside it is hidden so the words fit.
- This also fixes the Facing wall control overlapping the Show ceiling switch.
- Spec 1.26 (VIEW-01.10, VIEW-02.1 and PROD-04.1 updated).

### 0.12.0 (fit checks)
- New **Fit checks** panel at the bottom of the room's side panel, shown once the room has a product. It says **This layout works**, or **"2 things to check"** with each problem in plain words and a suggested fix.
- PLOP checks: products going **through a wall** or **taller than the ceiling**; products **overlapping** each other (a lamp above a sofa is fine, rugs never count); products **in a door's swing**, or **taller than the sill in front of a window**; products **clashing with fixed features** (beams, columns, built-ins, radiators, which want 150 mm free in front); and products marked **front clearance** that need about 500 mm free in front.
- Each warning has **Show me** (selects the product) and **I know, that’s fine** (hides that warning for that product; saved, and Undo brings it back).
- A product with something to check gets a **small dot** in the contents list and a **dashed warning outline** in 2D and 3D. Nothing ever blocks you from placing anything.
- **Not in this build yet**: walking space (FIT-02), sockets being covered, measure mode, wall and ceiling products, stacking.
- Spec 1.25. Room files go up to schema 3 (they remember dismissed warnings). Older rooms open as before; a backup is taken first.

### 0.11.0 (products in the room)
- **Find a product** box above the room views (or press **/**). Click a product to put it in the middle of the room, or drag it straight onto the plan or the 3D floor. Recently used products come first.
- A short message says what was added and how much it adds to the total ("Linen sofa added. ₹84,000.00 joins the total.").
- **Products show to scale** on the 2D plan (as their footprint, with a line along the front) and in 3D (as a box, or a cylinder for Round and Lamp, with the front photo on the front and other photos on their sides).
- **Drag a product** in the plan or in 3D. While dragging, a dark label shows its position from the room's centre and the gaps to the two nearest walls. It snaps to 10 mm, flush to a wall when close, and to the room's centre lines. Hold **Alt** to place freely. One drag is one Undo step.
- **Details panel** for a selected product: picture, size and price, **x and y from the centre** (type exact numbers, minus allowed), **height off the floor**, **Turned** (type an angle, or the 15° turn buttons), **Duplicate** and **Remove from room**.
- **Arrow keys** nudge the selected product 10 mm (Shift: 100 mm). **Delete** removes it (proposed).
- New **Products** group in the room's contents list.
- **Running total** at the top of the room screen: this room and the whole project.
- Library cards now say where each product is used.
- The 2D plan's wall letters now draw on top of products.
- **Not in this build yet**: furniture shapes (boxes and cylinders for now), fit warnings, stacking, wall and ceiling products, tilt, snapping to other products, budget %.
- Spec 1.23. Room files go up to schema 2 (they can hold products). Older rooms open as before; a backup is taken first.

### 0.10.0 (product library and Add product)
- **Library button** in the top bar of Home and of every project, next to Settings. It opens **Your library**, shared by all your projects (kept in Documents › PLOP Library).
- **Add product**, in 4 steps, as in the products mockup:
  1. **Photos**: front, side, back and top boxes. Click a box to choose a photo, or use "Choose photos from the computer". You can skip photos.
  2. **Shape and size**: the shape (box, sofa, chair, table, bed, rug, shelf, lamp, round) and width, depth and height.
  3. **Price and details**: name, category, price, and where it's from (only a note).
  4. **Notes**: as you type, plop. picks settings from everyday words (needs power, space in front, holds things on top; and for lights: warm, neutral, cool, soft, focused, bright, dim). You can change any of them.
  The preview on the right is to scale, with your front photo and a dotted 1.7 m person.
- **Product cards** with photo, name, size, price and "Not used yet". Search and category buttons. The **⋯** menu has Edit, Duplicate and Delete from library (with Undo).
- **Not in this build yet**: the preview draws a box (or a cylinder for Round and Lamp) for every shape; the proper furniture shapes come later. Background removal also comes later. Placing products in rooms is next (0.11.0).
- Spec 1.22. No change to project or room files; the library is a new file of its own.

### 0.9.1 (slower opening with a tune, and replay from the wordmark)
- **The opening is a little slower**: about 2.5 seconds instead of about 1.5, so each sound is heard on its own instead of one blur of noise. The letters, full stop and splash look exactly the same, just spaced out.
- **The opening sounds are a little tune**: the four letters climb a cheerful scale (do, mi, so, high do), the full stop lands with a deeper plop that bounces back up, and the splash sparkles up four high notes as the rings spread.
- **Click the "plop." wordmark on Home** to play the opening again. Home refreshes behind it (the project list reloads and the search box clears).
- Fixed a rare gap: closing plop. at the exact moment a room is moving to the Recycle Bin now always waits for the move to finish.
- Your yes to the rounder "boop" on the main tomato buttons is recorded (spec 1.21). The boop itself is unchanged.

### 0.9.0 (playful sounds and the Show ceiling switch)
- **Opening sounds**: each letter of "plop" now plays its own little plop as it lands, rising in pitch. The full stop lands with a deeper plop, and the striped splash sparkles. With "reduce motion" on in Windows, it's a single soft plop.
- **Button sounds**: every button press makes a soft tap, and the main tomato buttons make a rounder "boop" (proposed, see below). Typing, dragging and keyboard shortcuts stay silent.
- The **Sounds** switch in Settings (Look and sound) turns all of these off. Its description now reads "Playful little sounds when plop. opens and when you press buttons."
- **Show ceiling** switch in the bottom-right corner of the 3D view. It hides or shows the ceiling, starts on, and stays as you left it while you're on that screen.
- Clicking the ceiling in 3D selects it, ready for ceiling lights and finishes when products arrive. (This already worked; it now has a test so it can't break.)
- Spec 1.20: dropping ceiling lights, pendants, paint, wallpaper and moulding onto the ceiling is written into the products and finishes phases. Your three yeses from the products mockup are in too, and the mockup is marked approved.

### 0.8.0 (room card menu and room details)
- Every **room card** on the Project screen now has a **⋯** button (bottom right, like project cards on Home). Its menu has:
  - **Edit**: opens the room, where you can change anything about it.
  - **Details**: the room's specification in one place: type, shape, every wall's length, ceiling height, floor area, distance round the walls, doors and windows with their sizes, fixed features, sockets and lights, photos, and when it was made. **Edit room** takes you in.
  - **Rename**: the room's folder is renamed too.
  - **Duplicate**: a full copy called "Living room (2)", placed next to the original.
  - **Move to Recycle Bin**: asks first, then **Undo** brings it back. Otherwise the room's folder goes to the Recycle Bin a few seconds later. plop. never deletes it for good.
- Clicking the card itself still opens the room, as before. The room's name on the card now leaves room for the ⋯ button, so a very long name wraps a little sooner.
- Spec 1.19 (PROJ-06.4 to 06.8). Also records Keerthi's yes to the two 0.7.0 ideas, and that Pack project moves into the products phase. No change to the room file format.

### 0.7.0 (Phase 2 step 7: the 3D view)
- **3D view**, drawn like the room builder mockup: you stand in the room at eye height facing a wall, floor below, ceiling above, and the wall behind you is cut away so you can see in. Flat colours with ink outlines. Doors, windows, archways, fixed features, sockets and ceiling lights all show.
- **Turn to face a wall**: the ◀ ▶ arrows under the 3D view turn smoothly to the next wall, and the label says which one ("Facing wall B"). You can also turn, zoom and pan with the mouse, touch or pen; the room always stays upright.
- **2D plan / 3D / Side by side** switch above the view. **The room screen now opens side by side** (it showed only the plan before), as in the mockup.
- **Add a room**: the live preview gets the same switch and the 3D view, and also opens side by side. Because the preview is tall and narrow, the plan sits above the 3D there (proposed, see below). The plan is otherwise unchanged.
- **Click in 3D** to select a wall, the floor, the ceiling or anything in the room; it is outlined in blue and its details open, exactly as when you click it in the plan or the list. Selecting something in the list or the plan turns the 3D view to face its wall.
- **Drag in 3D**: drag a window, socket or feature on its wall to change its distance from the corner and its height (doors and archways only slide along). The numbers show in the corner of the 3D view while you drag, the typed fields follow, and each drag is one undo step. Ceiling lights slide across the ceiling.
- If a computer's graphics can't draw 3D, the 3D pane says so (without turn arrows) and the plan keeps working.
- The ceiling is cut away when you turn to look down from above, and in tall, narrow spaces "side by side" stacks the plan above the 3D (both agreed by Keerthi on 12 December).
- Spec 1.18. No change to the room file format.

### 0.6.0 (Phase 2 step 6: L-shaped and wall-by-wall rooms)
- **L-shaped rooms**: pick L-shaped and type the six walls A to F against the labelled preview. If the sides don't add up (E must be A + C, F must be B + D), plop. says which wall should be what, and waits until they match.
- **Wall by wall**: walk round the room typing each wall's length and the angle of the corner after it. Add or remove walls (3 to 40). If the walls end up to 20 mm short of the first corner, **Close the gap** fixes it in one click; bigger gaps show dotted on the plan for you to fix. Walls that cross are pointed out.
- Switching shapes keeps what you typed for each one, and wall by wall starts from the shape you had.
- On the room screen, changing wall A or C of an L changes E with it (B or D changes F). A wall-by-wall room's wall also shows its corner angle, which you can change.
- Length labels on the plan no longer sit on top of each other at an inside corner: the crowded one moves inside the room.
- Small layout fix: on Shape and size, the measurement boxes now fill their column, so six L-shape boxes fit without scrolling sideways.
- Draw on the grid is still to come.

- Spec 1.16: Keerthi agreed "Create room now", new items starting at the next free spot, "Add to the room" on the room screen, and removing photos from the list (ROOM-00.4, ROOM-08.6, ROOM-07.3, ROOM-07.4). The opening's striped splash is now written into the spec (APP-08.4) with a test, and a "No surprise changes" rule joins the change process and CLAUDE.md. No change to the app itself.

### 0.5.0 (Phase 2 step 5: doors, windows, features, sockets, lights and photos)
- **Add a room** now has all six steps: Name and type, Shape and size, **Doors and windows**, **Fixed features**, **Sockets and lights** and **Photos**. Only the name and size are needed; "Create room now" skips the rest.
- **Doors, windows and archways**: which wall, distance from the corner, width, height, and height from the floor for windows. Doors have a hinge side and open into or out of the room, with the swing drawn on the plan. If one runs past the end of its wall, is taller than the ceiling or overlaps another, plop. says why.
- **Fixed features**: radiator, column, beam, chimney breast, built-in cupboard, and **Something else** with your own name (for example AC unit).
- **Sockets and lights**: power, light point, switch, TV, network, phone or other, how many, and where: on a wall (distance from the corner and height) or on the ceiling. Kitchens start sockets at worktop height.
- **Drag to place** in the floor plan: drag any door, window, feature, socket or light. It slides along the nearest wall (or anywhere on the ceiling), snaps to 10 mm, and the typed numbers follow. Each drag is one undo step.
- **Photos**: choose them or drop them in. They are copied into the room's `photos` folder (the same picture is never stored twice) and your originals are never touched. Tips for good before-and-after photos sit beside them.
- On the **room screen**, the list now shows Doors and windows, Fixed features, and Sockets and lights by name, plus Photos. Click one to change its measurements, **Hide for now**, **Lock in place** / **Unlock to move**, or remove it. Fixed features are locked once the room is made, so they can't be knocked by accident.
- With nothing selected, **Add to the room** lets you add more doors, features, sockets and photos later.
- Dragging in 3D comes with the 3D view in a later build.

### 0.4.0 (Phase 2 step 4: your first room)
- **Add a room** on the Project screen now works. Give the room a name and a type, then its length, width and ceiling height. A live floor plan draws the room as you type, with every wall lettered A, B, C, D and its length shown.
- Type measurements however you like (`4.2 m`, `420 cm`, `4200`). Unusual sizes ask "Are you sure?" but are never blocked.
- Only rectangles for now. L-shaped, wall-by-wall and drawn rooms come in the next build, and doors, windows, fixed features, sockets, lights and photos after that.
- Each room gets its own folder inside the project (`rooms/Living room/`, with a `photos/` folder ready).
- Rooms show as cards on the Project screen, with a small floor plan and the floor area.
- The **room screen**: a calm list of what's in the room, the floor plan, and a details panel. Click a wall (in the plan or the list) to see and change its length and height. Lengths only show for the wall you clicked.
- **Undo and redo** (the arrows at the top, or Ctrl+Z and Ctrl+Y). Up to 200 steps.
- Rooms save themselves a moment after each change, Ctrl+S saves at once, and every change keeps a backup.
- Room file format version 1 (`room.plop.json`).

### 0.3.0 (Phase 1 step 3a: Settings and project details)
- A **Settings** screen (button at the top of Home, or click the units chip): measurement unit, currency for new projects, where new projects are saved, narrowest comfortable walkway, wall thickness for new rooms, Sounds on/off, and picture quality for renders. Everything saves the moment you change it.
- Measurements can be typed however you like: `1.1 m`, `110cm`, `3' 7"`, `43 in`. If plop. can't read it, it says so under the box.
- **Project details** on each project: its own unit and currency.
- Settings file format version 3 (older settings upgrade automatically).
- **Ctrl+S** (Cmd+S on Mac) saves on demand and shows "Saved ✓".
- If plop. crashes or the power goes, it reopens the project you had open.
- A **Storage** section in Settings: how much space your photos, design files, backups and downloads take, and a **Clear cache** button.
- A project made by a newer version of plop. shows "Made with a newer plop." and is left untouched.
- **Backups** on each project: a copy of the design is kept every time it changes (last 10, plus one a day for a week, text only). Restore any of them; what you had is backed up first.

### 0.2.0 (Phase 1 step 2: projects)
- **New project** now makes a real project: type a name, see where it will be saved, and plop. makes the folder in `Documents › PLOP Projects` and opens it.
- Home shows your projects as cards with a little drawn room, the number of rooms and when you last opened it, newest first. Search finds a project by name.
- Each card's ⋯ menu: Open, Rename (renames the folder too), Duplicate (copies everything except backups), Show in folder, Move to Recycle Bin.
- Moving a project to the Recycle Bin asks first, and shows **Undo** for 5 seconds. plop. never deletes anything permanently.
- A project whose folder has gone missing says "Can't find this project", with **Find it…** and **Remove from list** (which deletes nothing and can be undone).
- Two projects can never share a folder: the second "Our flat" becomes "Our flat (2)". Names are cleaned so they work on Windows and Mac.
- The Project screen is a placeholder until the room builder (Phase 2).
- Project file format version 1 (`project.plop.json`).

### 0.1.1 (first test versions, Phase 1 step 1; 0.1.0 was the same without sound)
- plop. opens with its animation: the letters plop in one by one, the blue full stop lands with a striped splash, and the screen slides away. A click or any key skips it. With "reduce motion" switched on in Windows, it simply fades.
- First time only, a Welcome screen asks how you measure and which currency you shop in, already filled in from your computer's region. Press Let's go and plop. remembers your choice.
- Home shows "Your projects" with the New project button. Making projects comes in the next step.
- A soft "plop" sound when the blue full stop lands in the opening. Sounds are very quiet and on by default; a switch to turn them off comes with the Settings screen (APP-10).
- plop. makes no internet connections at all, and the fonts are built in.
- Behind the scenes: the app skeleton, the design tokens (all colours and fonts in one file), settings saved safely, and automatic checks on Windows and Mac for every change.
- App version 0.1.1. Settings file format version 2 (adds the Sounds switch; version 1 settings upgrade automatically).

- Spec 1.9: very subtle sound effects, on by default with an off switch (APP-10).
- Spec 1.8: the Welcome screen fills in your unit and currency from your computer's region (APP-05.4), and removing or deleting a project shows a short Undo (APP-07.3). Agreed with Keerthi after the clickable mockup.
- Agreed the product spec (version 1.7) with Keerthi after three review rounds: customer journey, features, look and feel.
- Added the rulebook (`CLAUDE.md`), change process, plain-language technical guide, vision notes (Keerthi's own words), requests inbox and decision log. No app code yet.
