# Friday

Friday ekta chhoto 3D meye je tomar Windows desktop e thake: hate, boshe, ghumay, gaan shunle nache, ar tomar chhoto kaj kore dey. Shathe thake Mochi, or komla biral.

*Friday is a cute 3D friend who lives on your Windows desktop and helps with small tasks. She speaks Banglish. [English guide](#english) below.*

<img src="docs/friday.png" width="300" alt="Friday ar Mochi">

## Install

1. [Releases](https://github.com/tusher719/friday-desktop/releases/latest) page e jao.
2. `Friday-Setup-....exe` download koro.
3. File ta te double click koro. Install hoye Friday nije chalu hobe.

Windows "Windows protected your PC" dekhate pare, karon installer e kena signature nei. File ta ei page theke namano hole **More info > Run anyway** chapo.

**Lagbe:** Windows 10 ba 11 (64-bit), pray 500 MB khali jayga.

## Kivabe use korbe

| Ki korbe | Ki hobe |
| --- | --- |
| Friday ke click | Chat khule |
| Right-click | Shob option er menu |
| Dhore tano | Onno jaygay niye jao, chhure o dite paro |
| Mathay mouse bulao | Ador |
| `Ctrl + Alt + F` | Jekono jayga theke Friday ke dako |

Chat e likho, jemon:

- `10 min pore pani khabo mone koriyo`
- `protidin 10 tay osudh mone koriyo`
- `kaj: report lekha` ar `kajer list`
- `5 min timer`
- `file khojo: report`
- `download gochao` (age dekhabe, tumi button chaple tobei shorabe)
- `chrome kholo`, `volume 40`, `porer gaan`
- `chess kheli`, `mochi r shathe ball kheli`
- `good night`

Puro list er jonno chat e `help` likho.

<img src="docs/popup.png" width="720" alt="Kajer list, khela, calculator ar onno popup">

**PC chalu hole nije ashuk:** right-click > Setting > PC chalu hole nije ashbe.

## Update

Notun version ashle Friday jiggesh korbe update korbe kina.

- **Update koro:** nije namiye, install kore abar chalu hobe. Tomar kaj, note, reminder ar setting thik thakbe.
- **Ekhon na:** kichu bodlabe na, ar oi version er kotha abar nije tulbe na.

Nije dekhte: right-click > Setting > Notun version ache kina dekho. Oikhanei nije theke jiggesh kora bondho kora jay.

## Tomar tottho

- Kaj, note, reminder ar setting shudhu tomar PC te thake: `%APPDATA%\Desktop Assistant`. Kono account lage na, ar kono AI nei.
- Friday nije internet e jay shudhu GitHub e notun version ache kina dekhte. Weather jiggesh korle tokhon Open-Meteo te jay.
- React korar jonno Friday kon app khola ta dekhe, ar copy kora lekha app khola thaka porjonto mone rakhe. Duitai Setting theke bondho kora jay.

## Bondho ba uninstall

Bondho: right-click > Bondho koro. Uninstall: Windows Settings > Apps > Friday. Tomar kaj ar note tokhono theke jay; segulo o muchte chaile `%APPDATA%\Desktop Assistant` folder ta delete koro.

## English

**Install:** download `Friday-Setup-....exe` from [Releases](https://github.com/tusher719/friday-desktop/releases/latest) and run it. The installer is not signed, so Windows may warn you; choose **More info > Run anyway**.

**Use:** click Friday to chat, right-click for the menu, drag to move her, and type `help` in the chat for everything she understands.

**Update:** when a new version is out she asks first. Nothing is downloaded unless you choose **Update koro** (update); **Ekhon na** means not now.

**Privacy:** your data stays on your PC. Friday only goes online to look for a new version on GitHub, and to Open-Meteo when you ask for the weather.

## Code theke chalano

[Node.js 22](https://nodejs.org) ba notun lagbe.

```
git clone https://github.com/tusher719/friday-desktop.git
cd friday-desktop
npm install
npm start
```

Test: `npm test`. Code theke chalale update er kotha jiggesh kore na, `git pull` dao.

**Notun version chhara:** `package.json` ar `package-lock.json` er version barao (`npm version 1.1.0 --no-git-tag-version`), `NOTES.md` e ki notun ta lekho, commit ar `git push` koro. GitHub test kore installer baniye dekhe; Actions page e shobuj hole `git tag v1.1.0` ar `git push origin v1.1.0` dao, tokhon release hoy.

## Credits

- 3D model: Sendagaya Shino, VRoid Project (pixiv), bodlano hoyeche. License e bodlano ar onnoke deya allowed.
- [Electron](https://www.electronjs.org), [three.js](https://threejs.org), [three-vrm](https://github.com/pixiv/three-vrm), [Koffi](https://koffi.dev) (MIT)
- Weather: [Open-Meteo](https://open-meteo.com)

## License

Friday r code [MIT license](LICENSE) e: je keu use, bodlano ar share korte parbe, shudhu license er lekha ta shathe rakhte hobe. 3D model (`src/friday/assets/shino.vrm`) MIT te pore na, seta VRoid Project er nijer license e.

*The code is under the [MIT license](LICENSE). The 3D model is not; it stays under the VRoid Project's own terms.*
