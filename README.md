# Ayush Kumar: portfolio

Live at https://ayushdev077.github.io/devport/

Plain HTML, CSS and JavaScript. There is nothing to install or build.

| File | What it holds |
|---|---|
| `index.html` | All the text and links |
| `style.css` | Colours, fonts and layout |
| `main.js` | The sphere, the three project demos and the name effect |
| `terminal.js` | The contact terminal and its commands |
| `boot.js` | The opening sequence |
| `rain.js` | The falling characters behind the terminal's sphere |
| `assets` | Photos, and fonts with their licences |

## Receiving messages from the terminal

By default `ping` opens the visitor's email app with the message filled in. To have messages sent straight from the page:

1. Make a free form at https://formspree.io.
2. Copy the address it gives you, like `https://formspree.io/f/abcdwxyz`.
3. Paste it between the quotes of `FORM_URL` at the top of `terminal.js`.
4. Send yourself a test message.
