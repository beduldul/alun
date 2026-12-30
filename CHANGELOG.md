# Changelog

## 0.7.11

- Skipping a song on the Mac no longer holds up the screen for two seconds. With every new song, macOS turned over the cover in its own song box at the top of the screen, and that slowed down Alun, games and every other app. Alun now changes the song name there right away and lets the cover follow a moment later, when nothing in Alun is moving. macOS then swaps it in a fraction of the time, without the turn
- New colors always sweep across the background, forward and back. After the computer had been asleep, they could change all at once instead
- Skipping several songs in a row gives each one its own wave. The next wave waits for its turn instead of cutting off the one before
- Paused music stays paused. Coming back to Alun from another app could start it by itself on the Mac
- Alun is ready right away when you come back to it after a while. macOS used to put it to sleep behind other apps
- The equalizer follows play and pause while Alun is hidden
- Covers that load again keep their colors, so the background doesn't turn gray for a moment
- On a busy Windows computer, a background that couldn't start tries again instead of switching to a slower way of drawing

## 0.7.10

- Skipping songs no longer makes the background stutter or stop. On the Mac, the song name in the menu bar changed its width with every song, and macOS could hold up the whole screen while it moved the other icons around. The name now has a steady place, comes up a moment after the music starts, and stays through skips and short pauses
- Backgrounds keep their full sharpness. One busy moment on the computer used to make them softer and slower for minutes, on the Mac and even more on Windows. Alun now only steps back when the computer really can’t keep up, and always returns to full sharpness
- Moving to another window or resizing Alun no longer waits for the background to finish drawing
- Backgrounds stay just as smooth after Alun has been open for days
- Covers, lyrics, similar songs and updates open a fresh connection after the computer has slept, instead of trying the old one first

## 0.7.9

- Blend works for both of you now. Copy your invite link, your friend opens it, and sends one back. The same playlist is then on both Spotify accounts, whichever way each of you logs in. Spotify stopped letting apps read a friend's playlist, which is why the old invites came up empty
- A Blend has its own photo: your profile photo and your friend's, joined by a wave. Log in once more and Spotify shows it too
- Blend links open right in Alun, and Alun brings a new pick from both of you every day
- Full screen on Windows works every time. Alun could think it was still in full screen after Windows had made the window smaller, and a double click on the button could land on the one next to it
- A new version shows up by itself within a minute while Alun is open, already downloaded. You no longer have to close Alun or check for it
- Large libraries are much lighter. Drawing the list on the left takes a fraction of the time it did
- Playlists that didn't load say so and can be tried again

## 0.7.8

- The update box at the top right is alive now. It shows your own background, moving for real and in the colors of the song. It used to be a still picture that slid left and right
- All the work on covers runs in Rust: reading the picture, choosing its colors, and carving, weaving and engraving it into the background behind the lyrics. It looks exactly the same, and Home is held up about half as long when a song changes
- Lyrics are set line by line over a few frames when a song changes. A song with many lines used to hold up the screen for a moment
- Covers Alun has seen before get their colors right away, also after you close and open it
- Mixes from a large library are ready sooner
- Pick a color in Mixes is ready before you open it, counts songs you liked a moment ago, and no longer takes a cover that couldn’t load for black and white
- Covers that couldn’t load show a clean stand-in instead of a broken picture, and come back by themselves once you’re online again, along with their colors
- The Sea background gives back the memory of old cover engravings

## 0.7.7

- Much more of Alun runs in Rust, and it looks and works exactly as before: finding and timing lyrics, writing out how Japanese and Korean lyrics sound, choosing the colors of a cover, picking songs for the endless queue, finding similar songs, new releases and missing albums, keeping your listening journal, Blend, finding duplicates, and putting a shared video together
- Lyrics open more evenly the first time over the Sea background. The moon and the light on the water are painted by Rust now, away from everything that moves on screen
- Turning on the sea sounds no longer holds up the screen
- Songs whose lyrics turn out to be empty say so right away. Alun used to show an error and try five more times
- Alun asks for compressed answers from the internet, which saves data on a slow connection, and keeps only the parts it needs

## 0.7.6

- Every artist shows their albums, singles and guest songs again. The page said “Nothing here.” whenever Spotify didn’t answer. Alun now finds them another way, and offers to try again if that fails too
- Songs play again after Alun has been idle for hours. Spotify forgets a player that’s been quiet for long, and Alun kept looking for it under the wrong name until you quit and opened it again. Now it reconnects by itself, usually before you even press play, and the same goes for a dropped connection and for lossless sound
- Alun is much lighter on the Mac. The moving backgrounds are drawn by Rust itself, with exactly the same look, and playing music takes about a third of the processor time it did
- Alun rests while it’s minimized on Windows, and gives memory back. It kept drawing everything at full speed there
- Backgrounds keep step with the screen on Windows too
- Lyrics open right when you press, and the cover no longer blinks when you close them
- Songs change and albums open with less work. The colors of a cover are now worked out by Rust
- New releases asks Spotify far less often, so Spotify turns Alun down less
- The mini player fills its window evenly. It sat a little off to one side
- Your top says so when Spotify isn’t answering
- With animation effects off, the cover always shows in the background behind the lyrics

## 0.7.5

- Backgrounds move evenly all the time. They stuttered now and then, mostly while the color of a new song swept in
- Scrolling is even on Home, Search and every list. The background used to get in its way
- Covers fade in when they arrive from the internet. They used to pop up one by one
- Every box and menu fades out when you close it. On the Mac they vanished at once
- Search answers while you type, and a search you made before opens at once
- Alun keeps its line to Spotify open, so songs start sooner after a quiet moment
- The song view, the pages and the queue start moving gently. They used to skip the first few frames
- Showing and hiding the lyrics keeps the title still. Quick taps no longer land on a lyric line behind the button
- The mini player has a moving background again, and its close button sits straight
- Quick search keeps its rows in place while you type, and says so when it can't reach Spotify
- Strings and Ribbons no longer flash
- Day and night change every color in one smooth wave
- Settings opens smoothly

## 0.7.4

- Mercury and Paper show up on Windows. They stayed black there
- Mercury, Paper, Strings and Ribbons follow the music in one smooth motion. They used to jump on every beat
- If a computer can’t draw a background, Alun goes back to the sea instead of staying black

## 0.7.3

- Full screen works everywhere on Windows. F11 did nothing while the Spotify player inside Alun or a small window had the focus, and holding the key a little too long switched it straight back
- A full screen button at the top on Windows, next to the sea sounds
- Every shortcut keeps working after you click the Spotify player inside Alun
- The Shortcuts window is tidy again. Its names and keys were on top of each other
- Silk no longer jumps a moment after each song change
- The record slides out smoothly when you open the lyrics right after a song change
- Paint has no more broken lines
- The album title in the record crate stays clear of the cover in small windows
- Menus and lists have scroll bars that match the colors on Windows

## 0.7.2

- Six new backgrounds: Mercury, Grooves, Strings, Ribbons, Paper and Paint. Each one takes its colors from the cover and brings it back behind the lyrics in its own way: rising out of liquid metal, printed on a turning record, drawn in fine threads, carried by wide bands, cut from paper or brushed in thick oil. Song changes, share cards, updates, the mini player and quick search follow the one you pick, and with Alun EQ on they move a little with the beat
- Settings shows every background as a small picture, made from the song that's playing
- Your month: a calm look back at the songs, the artist and the hour that made it. It opens from Your top and ends in a card you can share
- Share cards that move. Choose Video in Share and get ten seconds of your background in motion with the lines lighting up, ready for a story
- Record crate: flip through your albums like in a record shop. Pull one out and play it. It's next to Saved albums on Home
- Room, Hall and Arena: every song sounds as if the band plays in front of you. Alun does this itself, in Alun EQ under Around you, and it's best on headphones
- Alun EQ softens harsh moments on its own, and leaves drums and bass alone
- Desktop lyrics: the line being sung floats over your other apps. Turn it on in Settings, and lock it to click through it
- Japanese and Korean lyrics show how they sound, in Latin letters under each line
- Rest view: leave the mouse alone while music plays, and the song fills the screen
- Shortcuts are yours to change, and many can work from any app
- The song title shows in the menu bar on a Mac, and the Windows taskbar has previous, play and next
- Low tide: a mix of songs you used to play a lot and then forgot
- The moon over the sea is tonight's moon, with its real phase
- Smoother all over. Changing songs, opening the lyrics, the queue, Settings and every page drop far fewer frames, and it all looks the same as before
- Fixes for the background. It stays when you go from Sea to another one and back quickly, the cover behind the lyrics no longer goes missing after you skip many songs in a row, and white covers no longer turn into hard stripes
- The queue always plays the song you click, also in the moment it changes. Before, it could play another one or stop working
- Long titles always fit in the Fraunces and New York fonts, and going straight back to your old font works
- Shortcuts no longer trip over keys that some keyboards and input methods send without a name

## 0.7.1

- Silk is about a quarter lighter to draw. A Mac froze while playing with 0.7.0, and heavy graphics work is the most likely reason. Silk also slows down while you work in another app
- Alun EQ is now easy to hear. Every sound is stronger, and Compare plays both sides equally loud
- Scrolling stays smooth. Long lists no longer hold up the page while you scroll, and playlists you opened before don't load again
- The library no longer blinks when you close the lyrics. Opening and closing them, and the queue, also starts without a jerk
- The update button is always in view. Long notes scroll inside the box
- Fixes for slow connections. Long playlists go on loading after the connection drops, the last playlist you press is the one that plays, liking several songs quickly keeps all of them, and a stuck lyrics request or update download gives up instead of waiting forever
- Fixes for the keyboard and the queue. Space pauses the music after you click a button or move a slider, Escape closes only the open menu, holding a key counts once, dragging a song in the queue still works when the song changes, and the "End of this song" timer stops before the next one

## 0.7.0

- Alun EQ: our own sound for every song, with deeper bass, clearer voices and more room. Pick from eight sounds or drag the curve to make your own. It's on from the start, and Settings has a switch back to Spotify's standard sound. On a Mac it needs macOS 14.2 or later, and macOS asks for your permission once
- After the update, Alun shows Sea and Silk side by side, both moving, so you can choose the one you like. You can change it any time in Settings
- New fonts: Inter, Geist, Figtree, Manrope, Instrument Sans, Plus Jakarta Sans, Nunito and Cormorant, plus San Francisco, SF Rounded and New York on the Mac
- Everything now runs at the full speed of your screen, up to 120 frames a second, in Sea and in Silk: scrolling, changing songs, opening pages, the lyrics, menus, the queue and the update screen. It looks the same as before
- Lyrics flow up in one smooth movement. Lines and words no longer pop out
- When the song changes, the text changes color with the wave instead of all at once
- Fixed the blink in the library when you close the lyrics, and in the title a moment after a song starts
- Fixed memory that kept growing with every song on the Mac. After dozens of songs, Alun now uses about as much as when it started
- Alun opens faster, and boxes such as your profile and Share open and close without a hitch. Scrolling the lyrics by hand is smoother too
- Pressing the lyrics or close button many times in a row no longer leaves the screen half open
- The mini player and quick search now change right away when you switch between Sea and Silk

## 0.6.1

- Silk: a second background for the whole app. Moving 3D cloth, dyed in the colors of the cover, that a wave runs through when the song changes. Choose Sea or Silk in Settings. Lyrics, share cards, updates, the mini player and quick search dress up to match
- Blend with a friend: one playlist from your music and theirs, a match score, and fresh songs every day
- Collaborative playlists: make one, turn one of your own into one, and see who added what
- Pin songs to the library and to Home, next to your pinned playlists and albums
- Songs play again on their own after the connection or Spotify's player drops. You no longer have to quit Alun
- Fixed the cover that moved up a little after opening a playlist, and the white block that stayed behind on a song
- Fixed the time bar and the moon jumping back to the start for a moment at the end of a song
- Fixed the words that jumped on the update screen
- Queue, library, tabs, buttons and lyrics now glide to their new place instead of appearing or disappearing at once
- Fixed New releases asking Spotify again and again when Spotify was limiting requests
- Fixed two titles on top of each other in the mini player after skipping quickly
- Much lighter on the Mac: the sea uses about a quarter of the processor it did, and next to nothing while the music is paused

## 0.6.0

- Fonts: choose from 15 in Settings. Titles, lyrics, the mini player and share cards all follow your choice
- Your Spotify photo is in the top right corner, and your profile opens smoothly from it
- Wrapped and Your Top Songs playlists in your library are pinned for you. Pin any other playlist, album or artist by pasting its Spotify link
- Sea sounds can be turned on and off in the lyrics too
- Clicking the search box always shows your recent searches
- Turning shuffle off now stays off and brings back the original order
- Pressing play or pause on an album or playlist no longer moves the title and the buttons
- The light on the water fades out gently when you leave the lyrics
- Fixed the highlight that stayed behind in the library and the queue, and the player bar changing brightness while you switch playlists
- Uses less memory after listening for a while, and changing songs is smoother, most of all in the lyrics

## 0.5.5

- The moon and sun now light the water the way they do at sea: a path of light that starts narrow at the horizon, widens towards you and glitters with the waves
- The sky and the sea keep moving while you open a list or a song, and no longer jump when Spotify corrects the time
- Going back to the previous song now sends the wave the other way, down from the top
- Pages change more cleanly: the old one leaves before the new one arrives, and a cover flies in front of its record
- Fixed Alun freezing when you quit it, and the old Alun staying open next to the new one after an update
- Closing Alun hides it at once on Mac and Windows

## 0.5.4

- Recent searches: click the search box to see the songs, albums, artists, playlists and podcasts you found before, with their covers. They're still there after you close Alun
- Remove one with the cross, or clear them all and undo it if you change your mind. Arrow keys and Enter work too
- Quick search starts with your recent searches
- Results stay in place while you type instead of disappearing after every letter
- When Spotify can't be reached, search says so and offers to try again
- Right-clicking a saved moment opens the song's menu

## 0.5.3

- Share looks new: five designs made from the cover, in three shapes and three colors, with the lyrics you choose, just the title, or only the picture
- Send a card to Instagram, WhatsApp, X, Telegram, Threads or Facebook in your browser, or save and copy it. Albums and playlists have cards too, also when nothing is playing
- Scrolling no longer freezes the waves, the moon and the time bar
- The mouse wheel scrolls smoothly on Windows, also in long lists and on slower computers
- Updates change over without a blink. From the next update on, the new Alun on a Mac opens right on top of the old one
- A button at the top opens Alun on GitHub

## 0.5.2

- Shuffle plays every song in the album or playlist, each one once, and the queue shows the order you really hear
- The shuffle button next to play works, also in the middle of a song and before anything plays
- Previous goes back to the song you came from, every time
- On a slow connection a skip stays on the song you asked for. Alun keeps trying until it plays, and no song gets lost
- Albums and playlists open the moment you click them, with their songs, and the cover flies into place
- Alun is where music plays from the start. No more asking to open Spotify on your phone first
- When your phone is the one playing, skip, previous, pause and play stay on the phone
- Moving, adding and removing songs in the queue changes what plays next
- The marker on the time bar no longer freezes after you save a moment or start a loop. Right-click a saved moment on the bar to remove it
- Repeat goes back to the start of the list instead of moving on to similar songs
- A list that failed to load tries again when you open it

## 0.5.1

- Songs start faster. The player gets ready while your library is still loading, and the title changes the moment you press play
- Pressing a few songs in a row always ends on the last one, and the time waits until you hear the music
- Play a single song and the queue fills with songs like it, instead of whatever was there before
- The queue button works in the full view and slides in over the lyrics
- Opening and closing the queue moves everything on the page together, on every page
- The title grows and shrinks word by word when you open and close the lyrics, with no blink
- Pressing the device button, the menu button or the sea sounds button again closes them
- The waves on the update screen never run out
- Artist names under a big title can be clicked again

## 0.5.0

- Lyrics move like water: every line glides on its own spring, and words light up exactly when they're sung on songs with word timing
- Alun finds lyrics for many more songs, and tries again by itself when the lyrics service is busy
- Lyrics without timing now move too. Click the line you hear and the rest lines up, and Alun remembers it for that song
- The full view is redrawn: the title sits right under the cover, with the next song beside it
- The sea is alive in the full view, with light on the water, deep swells and the cover engraved across the waves
- The title no longer jumps in size. It grows and shrinks smoothly when you open and close the lyrics
- The time bar glides instead of moving in small steps
- Songs without words show the cover engraving at full strength

## 0.4.2

- Alun no longer uses more and more memory the longer you listen
- Windows: closing the window quits Alun and stops the music
- The first time you open Alun, it walks you through logging in, with a picture for every step
- A full guide with pictures at beduldul.github.io/alun
- Songs you start in Alun play in its best quality right away. Alun Lossless takes over once you raise its quality
- The lossless window explains which plans have it, how to raise the quality, and how it plays right now
- Opening a playlist right after a song change keeps its animation, and a playlist that's gone takes you home
- Alun connects again by itself if Spotify's player fails to start

## 0.4.0

- The buttons above the lyrics work again
- Colors now match the cover, with skies and seas blended from its main colors
- The cover is engraved in waves behind the lyrics
- Library folders, grid and compact views, Your episodes and song details
- Add a whole album or playlist to the queue, and save the queue as a playlist
- Skip 15 seconds in podcasts, and jump to the playing song in any list
- Opening and closing the lyrics is smooth, with the cover and its record flying into place
- The player stays solid while the view changes, and a dropped connection is tried again
- Fixed a pink line above the lyrics and missing songs at the top of long lists

## 0.3.0

- Windows: animations and lyrics always move, even with Animation effects turned off
- Windows: Alun opens filling the screen, and F11 goes full screen
- Changing songs no longer flashes, and the queue slides in and out
- The first song starts much sooner after you open Alun
- Log in with your own Client ID, so nobody has to wait to be added
- Mixes, new releases, moments, sea sounds, your listening tide and a Settings page

## 0.2.0

- Alun finds new versions on GitHub and updates itself
- Covers, lyrics and the sea move more smoothly
- Now Playing on macOS shows one entry with the right song
- Free and Premium accounts both play inside Alun
