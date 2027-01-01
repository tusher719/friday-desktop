# Friday

Friday is a cute 3D friend who lives on your Windows desktop. She walks, sits on your windows, sleeps, dances when you play music, and helps with small everyday tasks. Mochi, her orange cat, comes along.

No account, no AI service, no tracking. Free and open source.

<img src="docs/friday.png" width="300" alt="Friday with her arms spread, and Mochi the cat sitting beside her">

## Features

- **Tasks, notes and reminders**, including repeating ones ("every 2 hours from 9 am to 10 pm")
- **Timers, a stopwatch and Pomodoro**
- **Find files and projects** by name
- **Tidy up** the desktop, Downloads or any folder. You see the list first, and it can be undone
- **Free up space, shrink pictures and zip files**
- **Control the PC:** open and close apps, volume, brightness, music, screenshots
- **For developers:** a project book, commit message suggestions, and reminders about uncommitted changes
- **Games:** chess, tic-tac-toe, memory, a word game, rock paper scissors, hide and seek
- **Just for fun:** outfits, moods, snacks, achievements, and a cat to play ball with

<img src="docs/popup.png" width="720" alt="The task list, the day, games, the calculator and other popups">

## Install

You need Windows 10 or 11 (64-bit) and about 500 MB of free space.

1. Go to the [latest release](https://github.com/tusher719/friday-desktop/releases/latest).
2. Download `Friday-Setup-....exe`.
3. Double-click the file. Friday installs and starts by herself.

Windows may show "Windows protected your PC", because the installer has no paid signature. If you downloaded it from this page, choose **More info > Run anyway**.

## How to use

| Do this | And this happens |
| --- | --- |
| Click Friday | The chat opens |
| Right-click her | The menu with everything she can do |
| Drag her | She moves. You can even throw her |
| Stroke her head | She likes that |
| `Ctrl + Alt + F` | Calls her from anywhere |

Type in the chat what you need:

| Type | What she does |
| --- | --- |
| `remind me to drink water in 10 minutes` | Reminds you once |
| `remind me every day at 10 am to take vitamins` | Reminds you every day |
| `task: send the report tomorrow` | Adds a task for that day |
| `set a timer for 5 minutes` | Rings when it is over |
| `find file report` | Looks for it by name |
| `tidy downloads` | Shows what she would move, then waits for you |
| `open chrome`, `volume 40`, `next song` | Controls the PC |
| `what is 15% of 800` | Does the maths |
| `play chess`, `play ball with mochi` | Plays with you |
| `good night` | Goes to sleep |

Type `help` for the full list. Friday matches fixed phrases and is not an AI, so other wordings may not work. She also understands Bangla, in Bangla script or Latin letters; her answers are in English.

**Start with Windows:** right-click > Settings > Start with Windows.

## Updates

When there is a new version, Friday asks whether you want it. Nothing is downloaded until you say yes, and your tasks, notes and settings stay as they are.

To check yourself: right-click > Settings > Check for updates. You can turn the question off in the same menu.

## Privacy

- Your tasks, notes, reminders and settings stay on your PC, in `%APPDATA%\Desktop Assistant`.
- Friday goes online by herself only to ask GitHub whether there is a new version.
- When you ask for the weather, the name of your town goes to [Open-Meteo](https://open-meteo.com).
- To react to what you do, she looks at which app is open. She also remembers copied text until she closes. Both can be turned off in Settings.

## Uninstall

Right-click > Quit, then Windows Settings > Apps > Friday > Uninstall. Your tasks and notes are kept. To remove them too, delete the folder `%APPDATA%\Desktop Assistant`.

## Run from source

You need Windows, [Git](https://git-scm.com) and [Node.js 22](https://nodejs.org) or newer.

```
git clone https://github.com/tusher719/friday-desktop.git
cd friday-desktop
npm install
npm start
```

Run the tests with `npm test`. A copy from source does not offer updates; use `git pull`.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how the code is organised and how a release is made. For security problems, see [SECURITY.md](SECURITY.md).

## Credits

- 3D model: Sendagaya Shino by the VRoid Project (pixiv), modified. Its terms allow changing it and passing it on.
- [Electron](https://www.electronjs.org), [three.js](https://threejs.org), [three-vrm](https://github.com/pixiv/three-vrm) and [Koffi](https://koffi.dev), all MIT
- Weather data: [Open-Meteo](https://open-meteo.com)

## License

The code is under the [MIT license](LICENSE): anyone may use, change and share it, as long as the license text stays with it.

The 3D model (`src/friday/assets/shino.vrm`) is not under the MIT license. It stays under the VRoid Project's own terms.
