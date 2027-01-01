# Contributing to Friday

Thank you for helping. Everything in this project is in English: code, comments, messages, issues and pull requests.

## Reporting a bug or an idea

Open an [issue](https://github.com/tusher719/friday-desktop/issues). For a bug, please tell:

- what you did, and the exact words if you typed something in the chat
- what happened, and what you expected
- your Windows version and Friday's version (right-click > Settings > Check for updates shows it)

## Changing the code

1. Fork the repository and make a branch.
2. Run `npm install`, then `npm start` to try it. Quit an installed Friday first, because only one can run at a time.
3. Make your change, and add a test for it if you can.
4. Run `npm test`. All tests have to pass. Some of them need `git` on the PATH.
5. Open a pull request that says what changed and why.

Keep a pull request to one thing. Please ask in an issue before starting something big or adding a dependency.

## Where things are

| Place | What is there |
| --- | --- |
| `src/main.js` | The Electron main process: windows, menu, settings |
| `src/english.js` | English sentences, one rule for each |
| `src/parser.js` | Turns any sentence into a command. The Bangla phrases are here |
| `src/brain.js` | What she does and answers for each command, and the `help` text |
| `src/when.js`, `src/due.js` | Dates and times in a sentence |
| `src/friday/` | The 3D girl, her clothes, the cat, and the popups |
| `src/renderer/` | The chat, the games and the colours |
| `test/` | Tests, run with Node's own test runner |

Some ids are Bangla words in Latin letters, like `golapi` (pink) or `mach` (fish). They are saved in people's settings, so they must not be renamed.

### Adding a command

1. Add a rule to `RULES` in `src/english.js`. A rule has to match the whole sentence.
2. Handle the command in `src/brain.js`, and name it in `HELP` there.
3. Add the sentence to `test/english.test.js`.

### A few rules

- Nothing leaves the PC unless the user asked for it.
- Ask before anything that cannot be undone: closing, deleting, moving, shutting down.
- Use short, plain English that is easy to read for people who learned it as a second language.

## Making a release

For maintainers:

1. Raise the version: `npm version 1.1.0 --no-git-tag-version`
2. Write what is new in `NOTES.md`. It becomes the text of the release.
3. Commit and push. GitHub tests Friday, builds the installer and tries it.
4. When that is green: `git tag v1.1.0`, then `git push origin v1.1.0`. This publishes the release.

## License

By contributing you agree that your work is under the [MIT license](LICENSE) of this project.
